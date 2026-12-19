import { createHash } from 'node:crypto';

import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore, Timestamp } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { logger } from 'firebase-functions';
import { defineSecret } from 'firebase-functions/params';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';

import {
  analyticsEvent,
  checkClaimEmail,
  claimSpace as claimSpaceCore,
  CLIENT_EVENTS,
  createInvitation as createInvitationCore,
  describeInvitation,
  finishWelcomeEmail,
  OnboardingError,
  regenerateInvitation as regenerateInvitationCore,
  revokeInvitation as revokeInvitationCore,
  takeWelcomeEmail,
  updateListing as updateListingCore,
} from './onboarding.js';
import { renderClaimVerificationEmail, renderWelcomeEmail } from './onboarding-email.js';
import {
  checkRateLimit,
  directSignInLink,
  isAllowedOrigin,
  LIMITS,
  normaliseEmail,
  renderSignInEmail,
  sanitiseContinueUrl,
  SITE_ORIGIN,
} from './sign-in-email.js';

initializeApp();

/**
 * The project's Firestore database is named "default" — not the special
 * "(default)" — and the storage bucket is named outright, as firebase.json
 * and .firebaserc explain. Both must match those files.
 */
const DATABASE_ID = 'default';
const BUCKET = 'common-grounds-8eaeb.firebasestorage.app';

/** Matches RECENT_SIGN_IN_MS in src/state/auth.tsx. */
const RECENT_SIGN_IN_SECONDS = 5 * 60;

/**
 * Deletes the caller's own account: their profile document with everything
 * under it (favourites included), their uploaded profile and event photos,
 * and finally the sign-in account itself.
 *
 * Only ever the caller — the uid comes from the verified ID token, never from
 * the request body — and only shortly after a sign-in, so an unattended,
 * signed-in browser is not enough to delete someone.
 *
 * Data goes first and the account last: if anything fails part-way, the
 * person can still sign in and try again, rather than being left with data
 * they can no longer reach.
 *
 * Conversations, event pages and concierge requests from the earlier product
 * involve other people and are left in place.
 */
export const deleteAccount = onCall(
  { region: 'us-central1', maxInstances: 5 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Sign in to delete your account.');
    }

    const authTime = Number(request.auth.token.auth_time ?? 0);
    if (Date.now() / 1000 - authTime > RECENT_SIGN_IN_SECONDS) {
      throw new HttpsError('failed-precondition', 'Sign in again to delete your account.');
    }

    // The profile and every subcollection under it, favourites included.
    const db = getFirestore(DATABASE_ID);
    await db.recursiveDelete(db.doc(`users/${uid}`));

    // users/{uid}/avatar.jpg and users/{uid}/events/*.
    await getStorage().bucket(BUCKET).deleteFiles({ prefix: `users/${uid}/` });

    // Spaces they claimed go back to being unclaimed, with the public
    // information Dibs listed them with, and their welcome email record goes.
    const owned = await db.collection('listings').where('ownerId', '==', uid).get();
    await Promise.all(owned.docs.map((listing) => listing.ref.delete()));
    await db.doc(`mail/welcome-${uid}`).delete();
    await getStorage().bucket(BUCKET).deleteFiles({ prefix: `listings/${uid}/` });

    await getAuth().deleteUser(uid);
    return { deleted: true };
  },
);

/**
 * Address lookup, proxied.
 *
 * The client used to call the geocoding services directly, which does not
 * survive contact with more than a few people: the rate limits published by
 * these services are per *application*, not per user, so twenty students
 * typing at once is twenty concurrent requests attributed to us. The OSM
 * geocoding policy asks callers to "set up a proxy and also enable caching of
 * requests", and asks that the service be swappable "without requiring a
 * software update" — neither is possible from inside a bundle someone has
 * already downloaded.
 *
 * One endpoint:
 *
 *   /api/address?q=...   one chosen address, resolved and authoritative
 *
 * Suggestions are not here. They come from a list of every Philadelphia street
 * that ships in the bundle, so nothing is asked of anyone while someone types
 * — see src/lib/street-index.ts. That leaves this called once per address a
 * person actually picks, which is low enough traffic that the proxy is now for
 * swappability and caching rather than for survival.
 *
 * The City of Philadelphia's Address Information System is the register of
 * record. The geocoder tried before it put 4823 Baltimore Ave in 19103 rather
 * than 19143; wrong ZIPs on listings would be invisible until somebody could
 * not find a venue.
 */

const PHILLY_AIS = 'https://api.phila.gov/ais/v1/search/';

/** Upstream is donated and best-effort; never hang a person's keystroke on it. */
const UPSTREAM_TIMEOUT_MS = 4000;

/**
 * A day. Addresses do not move, and this is the header Hosting's CDN obeys —
 * which is the cache the policy is really asking for, since it answers repeat
 * queries without the function or the provider seeing them at all.
 */
const CACHE_SECONDS = 86_400;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        // Identifying ourselves is a condition of use, and
        // a server-side call has no Referer to identify it.
        'User-Agent': 'Dibs/1.0 (+https://godibz.com)',
      },
    });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false, status: 504 };
  } finally {
    clearTimeout(timer);
  }
}

/** Block capitals are how the city answers; nobody wants to be shouted at. */
function tidyCase(text) {
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => (/\d/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function readQuery(request) {
  const raw = typeof request.query.q === 'string' ? request.query.q : '';
  // Capped so a malformed client cannot turn our quota into someone's toy.
  return raw.trim().slice(0, 120);
}

/** One chosen address, checked against the city's own register. */
async function resolveAddress(query) {
  const url = `${PHILLY_AIS}${encodeURIComponent(query)}?include_units=false&page_size=1`;
  const result = await fetchJson(url);

  // 404 is the city's way of saying it has never heard of the place, which is
  // an answer rather than a failure.
  if (!result.ok) return { found: false };

  const feature = result.body?.features?.[0];
  const street = feature?.properties?.street_address;
  if (!street) return { found: false };

  const coordinates = feature.geometry?.coordinates;
  const hasPin =
    Array.isArray(coordinates) &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1]);

  return {
    found: true,
    line1: tidyCase(street),
    postalCode: feature.properties.zip_code ?? '',
    // GeoJSON is [longitude, latitude] — the order to get wrong exactly once.
    lat: hasPin ? coordinates[1] : null,
    lng: hasPin ? coordinates[0] : null,
  };
}

export const api = onRequest(
  { region: 'us-central1', cors: false, maxInstances: 5 },
  async (request, response) => {
    const query = readQuery(request);
    if (query.length < 3) {
      response.status(400).json({ error: 'query too short' });
      return;
    }

    if (!request.path.replace(/^\/api/, '').startsWith('/address')) {
      response.status(404).json({ error: 'unknown endpoint' });
      return;
    }

    const body = await resolveAddress(query);

    // Upstream trouble must not be cached; a good answer should be, hard.
    response.set(
      'Cache-Control',
      body.error ? 'no-store' : `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
    );
    response.status(body.error ? 502 : 200).json(body);
  },
);

/**
 * Branded passwordless sign-in.
 *
 * Firebase's own sign-in email can only be lightly edited, comes from
 * noreply@<project>.firebaseapp.com and names the project rather than Dibs.
 * So the client asks this function instead: the Admin SDK generates the same
 * one-time link Firebase would have sent, and we send it ourselves, through
 * Resend, from our own domain.
 *
 * Nothing about the flow after the email changes. The link lands on
 * /auth/finish with the same parameters, and the browser that asked still
 * finishes without being asked for the address again.
 *
 * The link is a credential, so it is never returned to the caller, never
 * logged and never stored; only Resend and the recipient see it. Rate limits
 * are kept against hashes, so the throttle collection holds no addresses.
 */

const RESEND_API_KEY = defineSecret('RESEND_API_KEY');

/**
 * Resend only accepts a From on a domain verified in the account. Override
 * with SIGN_IN_FROM in functions/.env if the sender ever needs to change
 * without a code edit.
 */
const SIGN_IN_FROM = process.env.SIGN_IN_FROM || 'Dibs <noreply@godibz.com>';

/** Throttle records, written by the Admin SDK only; no rule allows clients. */
const THROTTLE = 'signInThrottle';

function hashKey(kind, value) {
  return `${kind}_${createHash('sha256').update(`${kind}:${value}`).digest('hex')}`;
}

/**
 * The caller's address, as Google's front end saw it. That front end appends
 * the address it received the connection from to X-Forwarded-For, so the last
 * entry is the one a client cannot forge; anything before it is whatever the
 * client chose to send.
 */
function clientIp(rawRequest) {
  const forwarded = rawRequest?.headers?.['x-forwarded-for'];
  const last = typeof forwarded === 'string' ? forwarded.split(',').pop().trim() : '';
  return last || rawRequest?.ip || 'unknown';
}

/**
 * Records this send against both the address and the IP, atomically, or
 * refuses it. Both must pass; a refused send records nothing.
 */
async function takeRateLimit(email, ip) {
  const db = getFirestore(DATABASE_ID);
  const keys = [
    { ref: db.collection(THROTTLE).doc(hashKey('email', email.toLowerCase())), limit: LIMITS.email },
    { ref: db.collection(THROTTLE).doc(hashKey('ip', ip)), limit: LIMITS.ip },
  ];

  return db.runTransaction(async (tx) => {
    const now = Date.now();
    const snapshots = await Promise.all(keys.map((key) => tx.get(key.ref)));
    const decisions = keys.map((key, i) =>
      checkRateLimit(snapshots[i].get('times'), now, key.limit),
    );
    if (decisions.some((d) => !d.allowed)) return false;

    keys.forEach((key, i) => {
      tx.set(key.ref, {
        times: decisions[i].times,
        // For a Firestore TTL policy on this field, so old records clear
        // themselves; correctness does not depend on it.
        expireAt: Timestamp.fromMillis(now + key.limit.windowSeconds * 1000),
      });
    });
    return true;
  });
}

const RESEND_TIMEOUT_MS = 10_000;

async function sendWithResend({ to, subject, html, text, label = 'sign-in email' }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY.value()}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ from: SIGN_IN_FROM, to: [to], subject, html, text }),
    });
    if (!response.ok) {
      // Resend's error names the problem (unverified domain, bad key) and
      // never echoes the message body, so it is safe to log.
      const detail = await response.json().catch(() => ({}));
      logger.error(`${label} rejected by Resend`, {
        status: response.status,
        name: detail?.name,
        message: detail?.message,
      });
      return false;
    }
    return true;
  } catch (error) {
    logger.error(`${label} could not reach Resend`, { name: error?.name });
    return false;
  } finally {
    clearTimeout(timer);
  }
}

export const sendSignInEmail = onCall(
  { region: 'us-central1', maxInstances: 5, secrets: [RESEND_API_KEY] },
  async (request) => {
    const email = normaliseEmail(request.data?.email);
    if (!email) {
      throw new HttpsError('invalid-argument', 'Enter a valid email address.');
    }
    const continueUrl = sanitiseContinueUrl(request.data?.continueUrl);
    if (!continueUrl) {
      throw new HttpsError('permission-denied', 'This site isn’t authorised for sign-in.');
    }

    if (!(await takeRateLimit(email, clientIp(request.rawRequest)))) {
      throw new HttpsError('resource-exhausted', 'Too many attempts. Wait a few minutes.');
    }

    let generated;
    try {
      generated = await getAuth().generateSignInWithEmailLink(email, {
        url: continueUrl,
        handleCodeInApp: true,
      });
    } catch (error) {
      // The code alone: the message can quote the continue URL.
      logger.error('could not generate a sign-in link', { code: error?.code });
      if (error?.code === 'auth/unauthorized-continue-uri') {
        throw new HttpsError('permission-denied', 'This site isn’t authorised for sign-in.');
      }
      throw new HttpsError('internal', 'Couldn’t create a sign-in link.');
    }

    const message = renderSignInEmail({ link: directSignInLink(generated, continueUrl), email });
    if (!(await sendWithResend({ to: email, ...message }))) {
      throw new HttpsError('unavailable', 'Couldn’t send the email. Try again.');
    }

    return { sent: true };
  },
);

// ——— Venue owner onboarding ————————————————————————————————————
//
// The rules live in onboarding.js, apart from Firebase, where they are
// tested. Here they meet Firestore, Storage, Auth and Resend.

/**
 * onboarding.js reads and writes through this: a document path in, plain
 * data out. Dates go in as Date and come back as Timestamp, which
 * onboarding.js reads with millis().
 */
function adminStore(db) {
  const view = (snapshot) => (snapshot.exists ? snapshot.data() : null);
  const toQuery = (collection, filters) =>
    filters.reduce((q, [field, op, value]) => q.where(field, op, value), db.collection(collection));
  return {
    async get(path) {
      return view(await db.doc(path).get());
    },
    async update(path, data) {
      await db.doc(path).update(data);
    },
    async set(path, data) {
      await db.doc(path).set(data);
    },
    runTransaction(fn) {
      return db.runTransaction((tx) =>
        fn({
          get: async (path) => view(await tx.get(db.doc(path))),
          query: async (collection, filters) =>
            (await tx.get(toQuery(collection, filters))).docs.map((d) => ({ id: d.id, data: d.data() })),
          set: (path, data) => void tx.set(db.doc(path), data),
          update: (path, data) => void tx.update(db.doc(path), data),
        }),
      );
    },
  };
}

const store = () => adminStore(getFirestore(DATABASE_ID));

/**
 * Under `npm run emulators` nothing is emailed: the onboarding emails are
 * written to the emulator log instead, link included, so the whole flow can
 * be walked through locally. Never true when deployed.
 */
const EMULATED = process.env.FUNCTIONS_EMULATOR === 'true';

/** Where Storage download URLs point: the bucket, or the local emulator. */
const STORAGE_ORIGIN = process.env.FIREBASE_STORAGE_EMULATOR_HOST
  ? `http://${process.env.FIREBASE_STORAGE_EMULATOR_HOST}`
  : 'https://firebasestorage.googleapis.com';

async function sendOnboardingEmail(message) {
  if (EMULATED) {
    logger.info(`[emulator] ${message.label} to ${message.to}`, { text: message.text });
    return true;
  }
  return sendWithResend(message);
}

/** HttpsError codes for onboarding.js's reasons. */
const REASON_CODES = {
  invalid: 'not-found',
  revoked: 'failed-precondition',
  expired: 'failed-precondition',
  claimed: 'already-exists',
  'already-invited': 'already-exists',
  'wrong-email': 'permission-denied',
  unverified: 'failed-precondition',
  notOwner: 'permission-denied',
  noListing: 'not-found',
  'invalid-input': 'invalid-argument',
  unauthenticated: 'unauthenticated',
};

/**
 * Turns a refusal into an HttpsError the client can show as it is. The
 * reason travels in `details`, with any per-field problems, so the client can
 * also act on it. Anything unexpected is logged by name only — never with the
 * request, which may hold a token — and reported generically.
 */
async function onboarding(label, work) {
  try {
    return await work();
  } catch (error) {
    if (error instanceof OnboardingError) {
      throw new HttpsError(REASON_CODES[error.reason] ?? 'failed-precondition', error.message, {
        reason: error.reason,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
        ...(error.emailHint ? { emailHint: error.emailHint } : {}),
      });
    }
    if (error instanceof HttpsError) throw error;
    logger.error(`${label} failed`, { name: error?.name, code: error?.code });
    throw new HttpsError('internal', 'Something went wrong on our side. Try again in a moment.');
  }
}

function requireTeam(request) {
  if (request.auth?.token?.admin !== true) {
    throw new HttpsError('permission-denied', 'Only the Dibs team can manage invitations.');
  }
  return request.auth.uid;
}

/** Best effort: the funnel must never cost someone their claim. */
async function recordEvent(path, event) {
  try {
    await getFirestore(DATABASE_ID).doc(path).set(event);
  } catch (error) {
    logger.warn('analytics event not recorded', { name: event.name, code: error?.code });
  }
}

/** The site the request came from, when it is ours; else the live site. */
function requestOrigin(request) {
  const origin = request.rawRequest?.headers?.origin;
  return typeof origin === 'string' && isAllowedOrigin(origin) ? origin : SITE_ORIGIN;
}

const CALLABLE = { region: 'us-central1', maxInstances: 10 };

/** Team: invite an owner to claim an unclaimed space. */
export const createInvitation = onCall(CALLABLE, (request) =>
  onboarding('createInvitation', () =>
    createInvitationCore(store(), {
      adminUid: requireTeam(request),
      venueId: request.data?.venueId,
      email: request.data?.email,
      seed: request.data?.seed,
      expiresInDays: request.data?.expiresInDays,
      now: new Date(),
    }),
  ),
);

/** Team: withdraw an invitation so its link stops working. */
export const revokeInvitation = onCall(CALLABLE, (request) =>
  onboarding('revokeInvitation', async () => {
    await revokeInvitationCore(store(), {
      adminUid: requireTeam(request),
      inviteId: String(request.data?.inviteId ?? ''),
      now: new Date(),
    });
    return { revoked: true };
  }),
);

/** Team: replace an invitation's link with a fresh one. */
export const regenerateInvitation = onCall(CALLABLE, (request) =>
  onboarding('regenerateInvitation', () =>
    regenerateInvitationCore(store(), {
      adminUid: requireTeam(request),
      inviteId: String(request.data?.inviteId ?? ''),
      email: request.data?.email,
      expiresInDays: request.data?.expiresInDays,
      now: new Date(),
    }),
  ),
);

/**
 * Anyone holding the link: which space it is for and whether it still works.
 * Records the view — the invitation page or the listing it leads to — against
 * the invitation's id, never its token.
 */
export const getInvitation = onCall(CALLABLE, (request) =>
  onboarding('getInvitation', async () => {
    const result = await describeInvitation(store(), {
      token: request.data?.token,
      uid: request.auth?.uid,
      now: new Date(),
    });
    const view =
      request.data?.context === 'preview' ? 'space_preview_viewed' : 'invitation_viewed';
    if (result.inviteId) {
      await recordEvent(
        `analytics_events/${view}-${result.inviteId}-${Date.now()}`,
        analyticsEvent(view, new Date(), {
          inviteId: result.inviteId,
          venueId: result.venueId,
          uid: request.auth?.uid,
          props: { state: result.state },
        }),
      );
    }
    return result;
  }),
);

/** The two funnel steps only a browser sees: a button pressed, a dialog opened. */
export const trackInvitation = onCall(CALLABLE, (request) =>
  onboarding('trackInvitation', async () => {
    const name = request.data?.event;
    if (!CLIENT_EVENTS.includes(name)) {
      throw new HttpsError('invalid-argument', 'Unknown event.');
    }
    const result = await describeInvitation(store(), {
      token: request.data?.token,
      uid: request.auth?.uid,
      now: new Date(),
    });
    if (result.inviteId) {
      await recordEvent(
        `analytics_events/${name}-${result.inviteId}-${Date.now()}`,
        analyticsEvent(name, new Date(), {
          inviteId: result.inviteId,
          venueId: result.venueId,
          uid: request.auth?.uid,
        }),
      );
    }
    return { recorded: Boolean(result.inviteId) };
  }),
);

/**
 * Emails the invited owner a one-time link that proves they hold the invited
 * address. Refused — before anything is sent — for a dead invitation or any
 * other address. The link is an ordinary Firebase email sign-in link, so
 * opening it signs in to the existing account for that address or creates
 * one; it is single-use and expires, and Firebase checks both.
 */
export const sendClaimVerification = onCall(
  { ...CALLABLE, secrets: [RESEND_API_KEY] },
  (request) =>
    onboarding('sendClaimVerification', async () => {
      const token = request.data?.token;
      const claim = await checkClaimEmail(store(), {
        token,
        email: request.data?.email,
        now: new Date(),
      });

      // Back to this invitation, to finish the claim, on the site that asked.
      const continueUrl = sanitiseContinueUrl(
        `${requestOrigin(request)}/auth/finish?returnTo=${encodeURIComponent(
          `/invite/${token}?step=complete`,
        )}`,
      );
      if (!continueUrl) {
        throw new HttpsError('permission-denied', 'This site isn’t authorised for sign-in.');
      }

      if (!(await takeRateLimit(claim.email, clientIp(request.rawRequest)))) {
        throw new HttpsError(
          'resource-exhausted',
          'We’ve sent several links already. Wait a few minutes, then try again.',
        );
      }

      let generated;
      try {
        generated = await getAuth().generateSignInWithEmailLink(claim.email, {
          url: continueUrl,
          handleCodeInApp: true,
        });
      } catch (error) {
        logger.error('could not generate a claim link', { code: error?.code });
        throw new HttpsError('internal', 'Couldn’t create a verification link. Try again.');
      }

      const message = renderClaimVerificationEmail({
        link: directSignInLink(generated, continueUrl),
        email: claim.email,
        venueName: claim.venueName,
      });
      if (
        !(await sendOnboardingEmail({ to: claim.email, ...message, label: 'claim verification email' }))
      ) {
        throw new HttpsError(
          'unavailable',
          'We couldn’t send the email just now. Check the address and try again in a moment.',
        );
      }

      await recordEvent(
        `analytics_events/verification_email_sent-${claim.inviteId}-${Date.now()}`,
        analyticsEvent('verification_email_sent', new Date(), {
          inviteId: claim.inviteId,
          venueId: claim.venueId,
          uid: request.auth?.uid,
        }),
      );
      return { sent: true };
    }),
);

/**
 * Claims the space for the signed-in account, once it has proved it holds
 * the invited address (the verified email on its ID token). Then sends the
 * welcome email, at most once per account however often this is retried.
 */
export const claimSpace = onCall(
  { ...CALLABLE, secrets: [RESEND_API_KEY] },
  (request) =>
    onboarding('claimSpace', async () => {
      const uid = request.auth?.uid;
      const db = store();
      const result = await claimSpaceCore(db, {
        token: request.data?.token,
        uid,
        email: request.auth?.token?.email,
        emailVerified: request.auth?.token?.email_verified === true,
        now: new Date(),
      });

      let welcomeEmail = 'skipped';
      const mail = await takeWelcomeEmail(db, { uid, now: new Date() });
      if (mail) {
        const sent = await sendOnboardingEmail({
          to: mail.to,
          ...renderWelcomeEmail({ origin: requestOrigin(request) }),
          label: 'welcome email',
        });
        await finishWelcomeEmail(db, { uid, sent, now: new Date() });
        welcomeEmail = sent ? 'sent' : 'failed';
      }

      return { ...result, welcomeEmail };
    }),
);

/**
 * An owner's edits to their own listing. Every write goes through here, so
 * ownership is checked by the server on every save; the rules refuse direct
 * client writes to listings outright. Photos that drop out of the gallery are
 * deleted from Storage afterwards.
 */
export const updateListing = onCall(CALLABLE, (request) =>
  onboarding('updateListing', async () => {
    const result = await updateListingCore(store(), {
      uid: request.auth?.uid,
      venueId: request.data?.venueId,
      changes: request.data?.changes,
      bucket: BUCKET,
      storageOrigin: STORAGE_ORIGIN,
      now: new Date(),
    });
    await Promise.all(
      result.removed.map((path) =>
        getStorage()
          .bucket(BUCKET)
          .file(path)
          .delete({ ignoreNotFound: true })
          .catch((error) => logger.warn('could not delete a removed photo', { code: error?.code })),
      ),
    );
    return { changed: result.changed };
  }),
);
