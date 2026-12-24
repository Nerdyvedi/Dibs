import { createHash, randomBytes, randomUUID } from 'node:crypto';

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
  inviteState,
  millis,
  normaliseInviteEmail,
  OnboardingError,
  publishHostListing,
  regenerateInvitation as regenerateInvitationCore,
  revokeInvitation as revokeInvitationCore,
  takeWelcomeEmail,
  updateListing as updateListingCore,
} from './onboarding.js';
import {
  accountRows,
  assertSuspendable,
  auditEntry,
  auditRow,
  authoriseAdmin,
  checkOrganiserMessage,
  checkPhotoBytes,
  conciergeEnquiryRow,
  finishInvitationSend,
  isSendKey,
  eventRow,
  invitationRow,
  organiserInvitationRecord,
  organiserInvitationRow,
  overviewCounts,
  parseAdminEmails,
  recordInvitationSend,
  saveVenue,
  setVenueArchived,
  takeInvitationSend,
  threadEnquiryRow,
  venuePhotoPrefix,
  venueRecordRow,
} from './admin.js';
import { checkInviteMessage, inviteFromHeader, inviteSender, renderInvitationEmail } from './invite-email.js';
import { renderClaimVerificationEmail, renderWelcomeEmail } from './onboarding-email.js';
import { ORGANISER_INVITE_URL, renderOrganiserInvitationEmail } from './organiser-invite-email.js';
import {
  ContactError,
  contactOrganiser as contactOrganiserCore,
  renderOrganiserEnquiryEmail,
} from './organiser-contact.js';
import {
  checkRateLimit,
  directSignInLink,
  ADMIN_ORIGIN,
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

/**
 * Sends one email. Truthy on success — Resend's id for the message when it
 * gives one — and false on any failure, which is logged without the message.
 * An idempotency key makes Resend send a repeated request only once.
 */
async function sendWithResend({
  to,
  subject,
  html,
  text,
  from = SIGN_IN_FROM,
  replyTo,
  headers,
  label = 'sign-in email',
  idempotencyKey,
}) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), RESEND_TIMEOUT_MS);
  try {
    const response = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${RESEND_API_KEY.value()}`,
        'Content-Type': 'application/json',
        ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
      },
      body: JSON.stringify({
        from,
        to: [to],
        subject,
        html,
        text,
        ...(replyTo ? { reply_to: replyTo } : {}),
        ...(headers ? { headers } : {}),
      }),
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
    const sent = await response.json().catch(() => ({}));
    return typeof sent?.id === 'string' && sent.id ? sent.id : true;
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
    async list(collection) {
      return (await db.collection(collection).get()).docs.map((d) => ({ id: d.id, data: d.data() }));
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
  noDraft: 'not-found',
  'invalid-input': 'invalid-argument',
  unauthenticated: 'unauthenticated',
  forbidden: 'permission-denied',
  'in-progress': 'aborted',
  'not-found': 'not-found',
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
    if (error instanceof OnboardingError || error instanceof ContactError) {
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

/**
 * A host publishing a venue they added themselves (no invitation). The draft
 * is theirs under the Firestore rules; this checks it is, checks every
 * required detail and photo, and creates the public listing with them as its
 * owner. Retrying returns the same listing, so repeated clicks publish once.
 */
export const publishListing = onCall(CALLABLE, (request) =>
  onboarding('publishListing', () =>
    publishHostListing(store(), {
      uid: request.auth?.uid,
      venueId: request.data?.venueId,
      accountEmail:
        request.auth?.token?.email_verified === true ? request.auth.token.email : undefined,
      bucket: BUCKET,
      storageOrigin: STORAGE_ORIGIN,
      now: new Date(),
    }),
  ),
);

/**
 * A space owner messaging a discoverable organiser from their profile, on
 * behalf of one of the owner's spaces. organiser-contact.js checks ownership
 * and the organiser's choice to be found; the thread and first message are
 * written here, by the Admin SDK, because the rules let no client open a
 * conversation as the space's side. A new conversation emails the organiser;
 * their address is read from Auth and never returned.
 */
export const contactOrganiser = onCall(
  { ...CALLABLE, secrets: [RESEND_API_KEY] },
  (request) =>
    onboarding('contactOrganiser', async () => {
      const db = getFirestore(DATABASE_ID);
      const result = await contactOrganiserCore(store(), {
        uid: request.auth?.uid,
        ownerFallbackName: request.auth?.token?.name,
        organiserId: request.data?.organiserId,
        venueId: request.data?.venueId,
        message: request.data?.message,
        messageId: db.collection('threads').doc().id,
        now: new Date(),
      });

      if (result.created) {
        // Best effort: the message is already delivered in the app.
        try {
          const organiser = await getAuth().getUser(request.data.organiserId);
          if (organiser.email) {
            await sendOnboardingEmail({
              to: organiser.email,
              ...renderOrganiserEnquiryEmail({
                ownerName: result.ownerName,
                spaceName: result.spaceName,
                organiserName: result.organiserName,
                message: result.body,
                origin: requestOrigin(request),
              }),
              label: 'organiser enquiry email',
              idempotencyKey: `organiser-enquiry/${result.threadId}`,
            });
          }
        } catch (error) {
          logger.warn('organiser enquiry email not sent', { code: error?.code });
        }
      }

      return { threadId: result.threadId };
    }),
);

// ——— The admin portal ————————————————————————————————————————
//
// admin.godibz.com. One callable, so there is one door: every request is
// checked against the allowlist before anything else is read, whichever
// action it asks for. The rules in admin.js are tested apart from Firebase;
// invitations go through the same onboarding.js transactions as the team
// tool, and are consumed only by claimSpace, after a successful claim.

/**
 * The two addresses that may use the portal, comma-separated. A secret rather
 * than a file in the repo, so no account is named in source control:
 *
 *   firebase functions:secrets:set ADMIN_EMAILS
 *
 * Empty, malformed or more than two addresses lets nobody in.
 */
const ADMIN_EMAILS = defineSecret('ADMIN_EMAILS');

function adminAllowlist() {
  const allowlist = parseAdminEmails(ADMIN_EMAILS.value());
  if (!allowlist) logger.error('ADMIN_EMAILS is missing or invalid; the admin portal is closed');
  return allowlist;
}

/**
 * Where invitation links point: the public site the owner will use. From the
 * admin portal that is godibz.com; locally and on previews it is the site
 * that asked, so a link made there can be opened there.
 */
function publicOrigin(request) {
  const origin = requestOrigin(request);
  return origin === ADMIN_ORIGIN ? SITE_ORIGIN : origin;
}

function invitationLink(origin, token) {
  return `${origin.replace(/\/$/, '')}/invite/${token}`;
}

async function listAllUsers() {
  const users = [];
  let pageToken;
  do {
    const page = await getAuth().listUsers(1000, pageToken);
    users.push(...page.users);
    pageToken = page.pageToken;
  } while (pageToken);
  return users;
}

/** Email addresses for these uids, 100 at a time as Auth allows. */
async function emailsFor(uids) {
  const unique = [...new Set(uids.filter(Boolean))];
  const emails = new Map();
  for (let i = 0; i < unique.length; i += 100) {
    const { users } = await getAuth().getUsers(unique.slice(i, i + 100).map((uid) => ({ uid })));
    for (const user of users) emails.set(user.uid, user.email ?? '');
  }
  return emails;
}

const byNewest = (key) => (a, b) => (b[key] ?? 0) - (a[key] ?? 0);

/** Every enquiry: requests to venues and requests to the Dibs team. */
async function allEnquiries(db) {
  const [threads, concierge] = await Promise.all([
    db.list('threads'),
    db.list('concierge_requests'),
  ]);
  return [
    ...threads.map(({ id, data }) => threadEnquiryRow(id, data)),
    ...concierge.map(({ id, data }) => conciergeEnquiryRow(id, data)),
  ].sort(byNewest('updatedAt'));
}

async function allEvents(db) {
  return (await db.list('events')).map(({ id, data }) => eventRow(id, data)).sort(byNewest('createdAt'));
}

/**
 * Writes the audit entry. After the action, never instead of it: an entry
 * that failed to write is logged loudly, but the action itself has happened
 * and must be reported as such.
 */
async function audit(entry) {
  try {
    await getFirestore(DATABASE_ID).collection('audit_logs').add(auditEntry({ ...entry, now: new Date() }));
  } catch (error) {
    logger.error('audit entry not recorded', { action: entry.action, code: error?.code });
  }
}

/**
 * The invitation an email will carry: a new one for the venue, the same one
 * if its link still works and the address is unchanged, or else a fresh link
 * that replaces it. Audited as the create and regenerate actions are.
 */
async function inviteForSend(db, { admin, data, email }) {
  if (!data.inviteId) {
    const { inviteId, token } = await createInvitationCore(db, {
      adminUid: admin.uid,
      venueId: data.venueId,
      email,
      seed: data.seed,
      expiresInDays: data.expiresInDays,
      now: new Date(),
    });
    await audit({
      action: 'invitation.create',
      admin,
      target: { type: 'invitation', id: inviteId },
      summary: `Invited an owner to claim ${String(data.seed?.name ?? data.venueId)}`,
      details: { venueId: data.venueId },
    });
    return { ...(await db.get(`invitations/${inviteId}`)), inviteId, token };
  }

  const previous = String(data.inviteId);
  const invite = await db.get(`invitations/${previous}`);
  if (!invite) throw new OnboardingError('invalid', 'No such invitation.');
  if (invite.supersededBy) {
    throw new OnboardingError('invalid', 'This invitation was replaced. Send the newer one instead.');
  }
  if (inviteState(invite, new Date()) === 'pending' && invite.email === email && invite.token) {
    return { ...invite, inviteId: previous };
  }
  const { inviteId, token } = await regenerateInvitationCore(db, {
    adminUid: admin.uid,
    inviteId: previous,
    email,
    expiresInDays: data.expiresInDays,
    now: new Date(),
  });
  await audit({
    action: 'invitation.regenerate',
    admin,
    target: { type: 'invitation', id: inviteId },
    summary: 'Regenerated an invitation link',
    details: { replaces: previous },
  });
  return { ...invite, inviteId, token };
}

const ADMIN_ACTIONS = {
  /** Who is signed in; the portal's own check that it may open. */
  session: ({ admin }) => ({ email: admin.email }),

  async overview({ allowlist }) {
    const db = store();
    const firestore = getFirestore(DATABASE_ID);
    const count = async (name) => (await firestore.collection(name).count().get()).data().count;
    const [invitations, listings, users, events, threads, concierge] = await Promise.all([
      db.list('invitations'),
      db.list('listings'),
      listAllUsers(),
      count('events'),
      count('threads'),
      count('concierge_requests'),
    ]);
    return overviewCounts({
      invitations,
      accounts: accountRows(users, listings, allowlist),
      events,
      enquiries: threads + concierge,
      now: new Date(),
    });
  },

  /**
   * The team's venue records, who has claimed what, every invitation, and
   * how many enquiries and events each venue has. The bundled catalogue
   * ships with the portal, which lays these over it as the public site does.
   */
  async venues() {
    const db = store();
    const now = new Date();
    const [records, listings, invitations, enquiries, events] = await Promise.all([
      db.list('venues'),
      db.list('listings'),
      db.list('invitations'),
      allEnquiries(db),
      allEvents(db),
    ]);
    const owners = await emailsFor(listings.map(({ data }) => data.ownerId));
    return {
      records: records.map(({ id, data }) => venueRecordRow(id, data)),
      claims: listings
        .filter(({ data }) => data.ownerId)
        .map(({ id, data }) => ({
          venueId: id,
          ownerId: data.ownerId,
          ownerEmail: owners.get(data.ownerId) ?? '',
          claimedAt: millis(data.claimedAt),
        })),
      invitations: invitations
        .map(({ id, data }) => invitationRow(id, data, now, () => null))
        .sort(byNewest('createdAt')),
      enquiries: enquiries.filter((row) => row.venueId),
      events: events.filter((row) => row.venueId),
    };
  },

  async saveVenue({ admin, data }) {
    const result = await saveVenue(store(), {
      venueId: data.venueId,
      fields: data.fields,
      photos: data.photos,
      bucket: BUCKET,
      storageOrigin: STORAGE_ORIGIN,
      now: new Date(),
    });
    if (result.created || result.changed.length > 0) {
      await audit({
        action: result.created ? 'venue.create' : 'venue.update',
        admin,
        target: { type: 'venue', id: result.venueId },
        summary: `${result.created ? 'Created' : 'Updated'} ${String(data.fields?.name ?? '').trim()}`,
        details: { fields: result.changed },
      });
    }
    return { venueId: result.venueId, created: result.created };
  },

  async setVenueArchived({ admin, data }) {
    const result = await setVenueArchived(store(), {
      venueId: data.venueId,
      archived: data.archived === true,
      now: new Date(),
    });
    await audit({
      action: result.archived ? 'venue.archive' : 'venue.restore',
      admin,
      target: { type: 'venue', id: result.venueId },
      summary: `${result.archived ? 'Archived' : 'Restored'} ${String(data.name ?? result.venueId)}`,
    });
    return result;
  },

  /**
   * One photo for a venue, as a base64 JPEG the portal has already
   * compressed. Stored with a download token, so it is readable without
   * opening the bucket to anyone; it joins the gallery only when the venue
   * is saved with it.
   */
  async uploadVenuePhoto({ admin, data }) {
    const venueId = String(data.venueId ?? '');
    if (!/^[a-z0-9][a-z0-9-]{0,79}$/.test(venueId)) {
      throw new HttpsError('invalid-argument', 'Save the venue before adding photos.');
    }
    const bytes = Buffer.from(String(data.base64 ?? ''), 'base64');
    checkPhotoBytes(bytes);
    const path = `${venuePhotoPrefix(venueId)}${Date.now().toString(36)}-${randomBytes(4).toString('hex')}.jpg`;
    const downloadToken = randomUUID();
    await getStorage()
      .bucket(BUCKET)
      .file(path)
      .save(bytes, {
        contentType: 'image/jpeg',
        metadata: { metadata: { firebaseStorageDownloadTokens: downloadToken } },
      });
    await audit({
      action: 'venue.photo_upload',
      admin,
      target: { type: 'venue', id: venueId },
      summary: 'Uploaded a photo',
      details: { path },
    });
    return {
      kind: 'upload',
      path,
      url: `${STORAGE_ORIGIN}/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=${downloadToken}`,
    };
  },

  /** Every account, with its profile and how many events and enquiries it has. */
  async organisers({ allowlist }) {
    const db = store();
    const [users, listings, profiles, events, enquiries] = await Promise.all([
      listAllUsers(),
      db.list('listings'),
      db.list('users'),
      allEvents(db),
      allEnquiries(db),
    ]);
    return { accounts: accountRows(users, listings, allowlist, { profiles, events, enquiries }) };
  },

  /** One organiser: their profile, their events, and everyone they have asked. */
  async organiser({ allowlist, data }) {
    const uid = String(data.uid ?? '');
    const db = store();
    let user;
    try {
      user = await getAuth().getUser(uid);
    } catch {
      throw new HttpsError('not-found', 'No such account.');
    }
    const [listings, profile, events, enquiries] = await Promise.all([
      db.list('listings'),
      db.get(`users/${uid}`),
      allEvents(db),
      allEnquiries(db),
    ]);
    const mine = (row) => row.organizerId === uid;
    const [account] = accountRows([user], listings, allowlist, {
      profiles: profile ? [{ id: uid, data: profile }] : [],
      events: events.filter(mine),
      enquiries: enquiries.filter(mine),
    });
    return { account, events: events.filter(mine), enquiries: enquiries.filter(mine) };
  },

  async setAccountSuspended({ admin, allowlist, data }) {
    const uid = String(data.uid ?? '');
    const suspended = data.suspended === true;
    let target;
    try {
      target = await getAuth().getUser(uid);
    } catch {
      target = null;
    }
    assertSuspendable({ target, admin, allowlist });
    await getAuth().updateUser(uid, { disabled: suspended });
    // A suspended account's sessions end at their next token refresh, within
    // the hour; reactivating leaves them to sign in again.
    if (suspended) await getAuth().revokeRefreshTokens(uid);
    await audit({
      action: suspended ? 'account.suspend' : 'account.reactivate',
      admin,
      target: { type: 'account', id: uid },
      summary: `${suspended ? 'Suspended' : 'Reactivated'} ${target.email ?? uid}`,
    });
    return { uid, suspended };
  },

  async events() {
    const db = store();
    const [events, enquiries] = await Promise.all([allEvents(db), allEnquiries(db)]);
    return { events, enquiries };
  },

  async invitations({ request }) {
    const now = new Date();
    const origin = publicOrigin(request);
    const invitations = await store().list('invitations');
    return {
      invitations: invitations
        .map(({ id, data }) => invitationRow(id, data, now, (token) => invitationLink(origin, token)))
        .sort(byNewest('createdAt')),
    };
  },

  async createInvitation({ admin, data, request }) {
    const { inviteId, token } = await createInvitationCore(store(), {
      adminUid: admin.uid,
      venueId: data.venueId,
      email: data.email,
      seed: data.seed,
      expiresInDays: data.expiresInDays,
      now: new Date(),
    });
    await audit({
      action: 'invitation.create',
      admin,
      target: { type: 'invitation', id: inviteId },
      summary: `Invited an owner to claim ${String(data.seed?.name ?? data.venueId)}`,
      details: { venueId: data.venueId },
    });
    return { inviteId, link: invitationLink(publicOrigin(request), token) };
  },

  async revokeInvitation({ admin, data }) {
    const inviteId = String(data.inviteId ?? '');
    await revokeInvitationCore(store(), { adminUid: admin.uid, inviteId, now: new Date() });
    await audit({
      action: 'invitation.revoke',
      admin,
      target: { type: 'invitation', id: inviteId },
      summary: 'Revoked an invitation',
    });
    return { revoked: true };
  },

  async regenerateInvitation({ admin, data, request }) {
    const previous = String(data.inviteId ?? '');
    const { inviteId, token } = await regenerateInvitationCore(store(), {
      adminUid: admin.uid,
      inviteId: previous,
      email: data.email || undefined,
      expiresInDays: data.expiresInDays,
      now: new Date(),
    });
    await audit({
      action: 'invitation.regenerate',
      admin,
      target: { type: 'invitation', id: inviteId },
      summary: 'Regenerated an invitation link',
      details: { replaces: previous },
    });
    return { inviteId, link: invitationLink(publicOrigin(request), token) };
  },

  /**
   * Emails a venue owner their invitation, written in the portal's composer.
   * With a venueId it creates the invitation, for the address it is sent to;
   * with an inviteId it sends that invitation again, issuing a fresh link
   * first if the link no longer works or the address has changed — so an
   * invitation always belongs to the address it was last sent to.
   *
   * The composer's send key makes a repeated click one email. The send is
   * recorded on the invitation either way, and reported rather than thrown,
   * so the portal can say what happened and offer a retry.
   */
  async sendInvitationEmail({ admin, data, request }) {
    const { value: message, errors } = checkInviteMessage(data);
    const email = normaliseInviteEmail(data.email);
    if (!email) errors.email = 'Enter the recipient’s email address.';
    if (Object.keys(errors).length > 0) {
      throw new OnboardingError('invalid-input', Object.values(errors)[0], { fieldErrors: errors });
    }
    if (!isSendKey(data.sendKey)) throw new HttpsError('invalid-argument', 'Reopen the composer and try again.');

    const db = store();
    const lease = `mail/invite-${createHash('sha256').update(data.sendKey).digest('hex').slice(0, 40)}`;
    const earlier = await takeInvitationSend(db, { path: lease, by: admin.uid, now: new Date() });
    if (earlier) return { ...earlier, repeated: true };

    let invitation = null;
    try {
      invitation = await inviteForSend(db, { admin, data, email });
      const link = invitationLink(publicOrigin(request), invitation.token);
      const venueName = invitation.seed?.name ?? invitation.venueId;
      // via 'gmail': the portal opens the letter as a draft in the
      // co-founder's own mailbox, which Gmail files in Primary where mail sent
      // through Resend lands in Promotions. Nothing is sent from here.
      const viaGmail = data.via === 'gmail';
      const outcome = viaGmail
        ? true
        : await sendOnboardingEmail({
            to: email,
            ...renderInvitationEmail({ link, venueName, ...message }),
            // From the co-founder by name, and replies — thoughts or an
            // opt-out — reach their own mailbox rather than a no-reply one.
            from: inviteFromHeader(message.senderName, SIGN_IN_FROM),
            replyTo: inviteSender(message.senderName)?.email ?? admin.email,
            label: 'invitation email',
            idempotencyKey: data.sendKey,
          });
      const now = new Date();
      const status = viaGmail ? 'drafted' : !outcome ? 'failed' : EMULATED ? 'logged' : 'sent';
      await recordInvitationSend(db, {
        inviteId: invitation.inviteId,
        send: {
          to: email,
          name: message.recipientName,
          sender: message.senderName,
          subject: message.subject,
          status,
          at: now,
          by: admin.email,
          ...(typeof outcome === 'string' ? { providerId: outcome } : {}),
        },
      });
      await audit({
        action: 'invitation.email',
        admin,
        target: { type: 'invitation', id: invitation.inviteId },
        summary: `${
          status === 'failed' ? 'Couldn’t email' : viaGmail ? 'Drafted in Gmail' : 'Emailed'
        } the invitation for ${venueName}`,
        details: { venueId: invitation.venueId, to: email, status },
      });
      const result = {
        inviteId: invitation.inviteId,
        link,
        to: email,
        status,
        sentAt: now.getTime(),
      };
      await finishInvitationSend(db, { path: lease, status, result: status === 'failed' ? null : result, now });
      return result;
    } catch (error) {
      await finishInvitationSend(db, { path: lease, status: 'failed', now: new Date() }).catch(() => {});
      throw error;
    }
  },

  /** Every organiser invitation email, newest first. */
  async organiserInvitations() {
    const records = await store().list('organiser_invitations');
    return {
      invitations: records
        .map(({ id, data }) => organiserInvitationRow(id, data))
        .sort(byNewest('at')),
    };
  },

  /**
   * Emails an event organiser an invitation to the pilot, written in the
   * portal's composer. Every one carries the same public link,
   * /invite/organiser: there is nothing to claim, so nothing to keep secret.
   *
   * As with venue invitations, the composer's send key makes a repeated
   * click one email, and the outcome is recorded and reported rather than
   * thrown, so the portal can show it in the history and offer a retry.
   */
  async sendOrganiserInvitation({ admin, data }) {
    const { value: message, errors } = checkInviteMessage(data);
    checkOrganiserMessage(message, errors);
    const email = normaliseInviteEmail(data.email);
    if (!email) errors.email = 'Enter the recipient’s email address.';
    if (Object.keys(errors).length > 0) {
      throw new OnboardingError('invalid-input', Object.values(errors)[0], { fieldErrors: errors });
    }
    if (!isSendKey(data.sendKey)) throw new HttpsError('invalid-argument', 'Reopen the composer and try again.');

    const db = store();
    const keyHash = createHash('sha256').update(data.sendKey).digest('hex').slice(0, 40);
    const lease = `mail/organiser-invite-${keyHash}`;
    const earlier = await takeInvitationSend(db, { path: lease, by: admin.uid, now: new Date() });
    if (earlier) return { ...earlier, repeated: true };

    try {
      // Only for the history: the invitation page signs an existing account
      // in rather than making another, whatever this says.
      const existingAccount = await getAuth()
        .getUserByEmail(email)
        .then(() => true)
        .catch(() => false);
      const outcome = await sendOnboardingEmail({
        to: email,
        ...renderOrganiserInvitationEmail({ link: ORGANISER_INVITE_URL, ...message }),
        // From the co-founder by name; replies reach their own mailbox.
        from: inviteFromHeader(message.senderName, SIGN_IN_FROM),
        replyTo: inviteSender(message.senderName)?.email ?? admin.email,
        label: 'organiser invitation email',
        idempotencyKey: data.sendKey,
      });
      const now = new Date();
      const status = !outcome ? 'failed' : EMULATED ? 'logged' : 'sent';
      // Keyed by the attempt, so a retried request updates its own record.
      await db.set(
        `organiser_invitations/${keyHash}`,
        organiserInvitationRecord({
          email,
          message,
          status,
          now,
          by: admin.email,
          existingAccount,
          providerId: typeof outcome === 'string' ? outcome : undefined,
        }),
      );
      await audit({
        action: 'organiser_invitation.email',
        admin,
        target: { type: 'organiser_invitation', id: keyHash },
        summary: `${status === 'failed' ? 'Couldn’t email' : 'Emailed'} an organiser invitation to ${email}`,
        details: { to: email, status },
      });
      const result = { id: keyHash, to: email, status, sentAt: now.getTime(), existingAccount };
      await finishInvitationSend(db, { path: lease, status, result: status === 'failed' ? null : result, now });
      return result;
    } catch (error) {
      await finishInvitationSend(db, { path: lease, status: 'failed', now: new Date() }).catch(() => {});
      throw error;
    }
  },

  async auditLogs() {
    const snapshot = await getFirestore(DATABASE_ID)
      .collection('audit_logs')
      .orderBy('at', 'desc')
      .limit(500)
      .get();
    return { entries: snapshot.docs.map((d) => auditRow(d.id, d.data())) };
  },
};

export const adminApi = onCall({ ...CALLABLE, secrets: [ADMIN_EMAILS, RESEND_API_KEY] }, (request) =>
  onboarding('adminApi', async () => {
    // First, before the action is even looked at.
    const allowlist = adminAllowlist();
    const admin = authoriseAdmin(request.auth, allowlist);

    const action = request.data?.action;
    const handler =
      typeof action === 'string' && Object.hasOwn(ADMIN_ACTIONS, action) ? ADMIN_ACTIONS[action] : null;
    if (!handler) throw new HttpsError('invalid-argument', 'Unknown admin action.');
    return handler({ admin, allowlist, data: request.data ?? {}, request });
  }),
);
