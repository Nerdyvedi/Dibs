/**
 * Venue owner onboarding: invitations, claiming a space, and the owner's
 * edits to their listing.
 *
 * This is the part with rules in it, and it is kept apart from Firebase so it
 * can be tested without an emulator: every function takes a `store` — a thin
 * view of Firestore (see adminStore in index.js, and the in-memory one in
 * onboarding.test.js) — and the current time. index.js wraps these as
 * callable functions; nothing here sends email or touches Storage.
 *
 * Collections (see docs/data-model.md):
 *
 *   invitations/{inviteId}            one invitation to claim one space
 *   listings/{venueId}                a claimed space, as its owner edits it
 *   users/{uid}/notifications/welcome the persistent welcome in the portal
 *   mail/welcome-{uid}                the welcome email, sent at most once
 *   analytics_events/{id}             the onboarding funnel
 *
 * An invitation's id is a hash of its token. The token is the secret in the
 * link; the id is safe to put in analytics and logs, and lets a claim look an
 * invitation up inside a transaction without a query.
 */

import { createHash, randomBytes } from 'node:crypto';

export const INVITE_TTL_DAYS = 30;
export const MAX_INVITE_TTL_DAYS = 90;
export const MAX_PHOTOS = 20;

// ——— Errors ————————————————————————————————————————————————

/**
 * A refusal the person can act on. `reason` is stable and machine-readable;
 * `message` is written to be shown as it is.
 */
export class OnboardingError extends Error {
  constructor(reason, message, extra = {}) {
    super(message);
    this.name = 'OnboardingError';
    this.reason = reason;
    Object.assign(this, extra);
  }
}

const MESSAGES = {
  invalid:
    'This invitation link isn’t valid. Check that you opened the whole link from your email.',
  revoked: 'This invitation has been withdrawn. Ask the Dibs team for a new one.',
  expired: 'This invitation has expired. Ask the Dibs team to send you a new one.',
  claimed: 'This space has already been claimed. If that wasn’t you, contact the Dibs team.',
  unverified: 'Confirm your email address before claiming this space.',
  notOwner: 'You can only change spaces you own.',
  noListing: 'That listing doesn’t exist.',
  noDraft: 'That draft doesn’t exist. It may have been deleted.',
};

function wrongEmail(invite) {
  return new OnboardingError(
    'wrong-email',
    `This invitation was sent to a different email address (${maskEmail(invite.email)}). ` +
      'Use that address, or ask the Dibs team to update your invitation.',
    { emailHint: maskEmail(invite.email) },
  );
}

// ——— Tokens, ids and email addresses ———————————————————————————

/** 32 random bytes, URL-safe: what goes in the link. */
export function newToken() {
  return randomBytes(32).toString('base64url');
}

export function isWellFormedToken(token) {
  return typeof token === 'string' && /^[A-Za-z0-9_-]{32,64}$/.test(token);
}

/** The invitation's document id. One-way, so the id never reveals the token. */
export function inviteIdFor(token) {
  return createHash('sha256').update(`invite:${token}`).digest('hex').slice(0, 40);
}

/**
 * Lower case and trimmed. Addresses are compared this way everywhere; the
 * local part is technically case-sensitive, but no provider treats it so.
 */
export function normaliseInviteEmail(raw) {
  if (typeof raw !== 'string') return null;
  const email = raw.trim().toLowerCase();
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return null;
  return email;
}

/** "ve•••@upenn.edu": enough to recognise, not enough to harvest. */
export function maskEmail(email) {
  if (typeof email !== 'string' || !email.includes('@')) return '';
  const [local, domain] = email.split('@');
  return `${local.slice(0, Math.min(2, Math.max(1, local.length - 1)))}•••@${domain}`;
}

export function isVenueId(raw) {
  return typeof raw === 'string' && /^[a-z0-9][a-z0-9-]{0,79}$/.test(raw);
}

/** Firestore Timestamp, Date or number → milliseconds. */
export function millis(value) {
  if (value == null) return null;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'number') return value;
  if (typeof value.toMillis === 'function') return value.toMillis();
  return null;
}

/**
 * Where an invitation stands. "expired" is worked out from the clock rather
 * than stored, so nothing has to run for an invitation to lapse.
 */
export function inviteState(invite, now) {
  if (!invite) return 'invalid';
  if (invite.status === 'redeemed') return 'redeemed';
  if (invite.status === 'revoked') return 'revoked';
  const expiresAt = millis(invite.expiresAt);
  if (expiresAt !== null && expiresAt <= now.getTime()) return 'expired';
  return 'pending';
}

function invitePath(inviteId) {
  return `invitations/${inviteId}`;
}

function listingPath(venueId) {
  return `listings/${venueId}`;
}

// ——— Listing fields ————————————————————————————————————————————

/**
 * Every field an owner can edit, with its limit. The client mirrors these in
 * src/lib/listing-model.ts so the form can say so before saving; this copy is
 * the one that holds.
 */
export const TEXT_FIELDS = {
  name: { max: 120, required: true },
  displayType: { max: 80 },
  neighborhood: { max: 80 },
  purposeSummary: { max: 280 },
  description: { max: 4000 },
  address: { max: 200 },
  capacity: { max: 120 },
  phone: { max: 40 },
  email: { max: 254 },
  website: { max: 500 },
};

export const LIST_FIELDS = {
  amenities: { maxItems: 30, maxLength: 60 },
  eventUses: { maxItems: 20, maxLength: 60 },
};

function cleanText(value) {
  // Collapse runs of spaces within lines, keep paragraph breaks.
  return String(value)
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

function cleanList(value, { maxItems, maxLength }, field, errors) {
  if (!Array.isArray(value)) {
    errors[field] = 'Must be a list.';
    return undefined;
  }
  const seen = new Set();
  const items = [];
  for (const raw of value) {
    if (typeof raw !== 'string') continue;
    const item = raw.replace(/\s+/g, ' ').trim();
    if (!item) continue;
    if (item.length > maxLength) {
      errors[field] = `Keep each one under ${maxLength} characters.`;
      return undefined;
    }
    const key = item.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  if (items.length > maxItems) {
    errors[field] = `Add up to ${maxItems}.`;
    return undefined;
  }
  return items;
}

/**
 * Checks and tidies listing fields. Unknown keys are dropped; with `partial`,
 * only the fields present are checked. Throws with every field's problem at
 * once, so a form can show them together.
 */
export function sanitiseListingFields(input, { partial = false } = {}) {
  if (!input || typeof input !== 'object') {
    throw new OnboardingError('invalid-input', 'Nothing to save.');
  }
  const errors = {};
  const value = {};

  for (const [field, rule] of Object.entries(TEXT_FIELDS)) {
    if (!(field in input)) {
      if (!partial && rule.required) errors[field] = 'Required.';
      continue;
    }
    const raw = input[field];
    if (raw != null && typeof raw !== 'string') {
      errors[field] = 'Must be text.';
      continue;
    }
    const text = raw == null ? '' : cleanText(raw);
    if (rule.required && !text) {
      errors[field] = 'Required.';
      continue;
    }
    if (text.length > rule.max) {
      errors[field] = `Keep it under ${rule.max} characters.`;
      continue;
    }
    value[field] = text;
  }

  if (value.email && !normaliseInviteEmail(value.email)) {
    errors.email = 'Enter a valid email address, or leave it blank.';
  }
  if (value.website && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(value.website)) {
    errors.website = 'Enter a full web address starting with https://, or leave it blank.';
  }
  if (value.phone && !/^[+()\d\s.-]{7,40}$/.test(value.phone)) {
    errors.phone = 'Enter a phone number using digits, spaces, dashes or brackets.';
  }

  for (const [field, rule] of Object.entries(LIST_FIELDS)) {
    if (!(field in input)) continue;
    const list = cleanList(input[field], rule, field, errors);
    if (list) value[field] = list;
  }

  if (Object.keys(errors).length > 0) {
    throw new OnboardingError('invalid-input', 'Some details need another look.', {
      fieldErrors: errors,
    });
  }
  return value;
}

/**
 * Photos are an ordered list, cover first. An entry is either the reference
 * photograph Dibs already had for the venue, or an upload of the owner's.
 *
 * An upload must sit under this owner's folder for this venue, and its URL
 * must be the bucket's own download URL for that file — so a listing can only
 * ever show photos its owner uploaded for it.
 */
export function sanitisePhotos(
  raw,
  {
    uid,
    venueId,
    bucket,
    referenceAvailable,
    storageOrigin = 'https://firebasestorage.googleapis.com',
    inherited = [],
  },
) {
  if (!Array.isArray(raw)) throw new OnboardingError('invalid-input', 'Photos must be a list.');
  if (raw.length > MAX_PHOTOS) {
    throw new OnboardingError('invalid-input', `A listing can have up to ${MAX_PHOTOS} photos.`);
  }
  const prefix = `listings/${uid}/${venueId}/`;
  // The team's photos the listing started with (see teamGallery): the owner
  // may keep, reorder or drop them, exactly as they are, but never add one.
  const kept = new Map(
    inherited
      .filter((p) => p?.kind === 'upload' && p.path?.startsWith(teamPhotoPrefix(venueId)))
      .map((p) => [p.path, p.url]),
  );
  const seen = new Set();
  const photos = raw.map((entry) => {
    if (entry?.kind === 'upload' && kept.has(entry.path) && kept.get(entry.path) === entry.url) {
      if (seen.has(entry.path)) throw new OnboardingError('invalid-input', 'A photo appears twice.');
      seen.add(entry.path);
      return { kind: 'upload', path: entry.path, url: entry.url };
    }
    if (entry?.kind === 'reference') {
      if (!referenceAvailable) {
        throw new OnboardingError('invalid-input', 'That photo isn’t available for this listing.');
      }
      if (seen.has('reference'))
        throw new OnboardingError('invalid-input', 'A photo appears twice.');
      seen.add('reference');
      return { kind: 'reference' };
    }
    if (
      entry?.kind !== 'upload' ||
      typeof entry.path !== 'string' ||
      typeof entry.url !== 'string'
    ) {
      throw new OnboardingError('invalid-input', 'One of the photos isn’t valid.');
    }
    const name = entry.path.slice(prefix.length);
    if (!entry.path.startsWith(prefix) || !/^[A-Za-z0-9_-]{1,64}\.jpg$/.test(name)) {
      throw new OnboardingError(
        'invalid-input',
        'One of the photos wasn’t uploaded for this listing.',
      );
    }
    const expected = `${storageOrigin}/v0/b/${bucket}/o/${encodeURIComponent(entry.path)}?`;
    if (!entry.url.startsWith(expected) || entry.url.length > 1000) {
      throw new OnboardingError(
        'invalid-input',
        'One of the photos wasn’t uploaded for this listing.',
      );
    }
    if (seen.has(entry.path)) throw new OnboardingError('invalid-input', 'A photo appears twice.');
    seen.add(entry.path);
    return { kind: 'upload', path: entry.path, url: entry.url };
  });
  return photos;
}

/** Upload paths in `before` that `after` no longer uses. */
export function removedUploads(before, after) {
  const kept = new Set((after ?? []).filter((p) => p.kind === 'upload').map((p) => p.path));
  return (
    (before ?? [])
      .filter((p) => p?.kind === 'upload' && !kept.has(p.path))
      .map((p) => p.path)
      // Only the owner's own files. A team photo the owner drops stays in
      // Storage: the venue's record in the admin portal still shows it.
      .filter((path) => path.startsWith('listings/'))
  );
}

/** Where the Dibs team's photos of a venue are stored (admin.js uploads them). */
export function teamPhotoPrefix(venueId) {
  return `venue-photos/${venueId}/`;
}

/**
 * The gallery a claimed listing starts with when the team keeps a record of
 * the venue (venues/{venueId}): the photos the invitation page and the public
 * listing were already showing, so claiming never takes them away. Null when
 * there is no record gallery, and the invitation's seed decides instead.
 */
export function teamGallery(record, venueId) {
  if (!Array.isArray(record?.photos)) return null;
  const prefix = teamPhotoPrefix(venueId);
  const seen = new Set();
  const photos = [];
  for (const entry of record.photos) {
    const key = entry?.kind === 'reference' ? 'reference' : entry?.path;
    if (!key || seen.has(key)) continue;
    if (entry.kind === 'reference') {
      photos.push({ kind: 'reference' });
    } else if (
      entry.kind === 'upload' &&
      typeof entry.path === 'string' &&
      entry.path.startsWith(prefix) &&
      typeof entry.url === 'string'
    ) {
      photos.push({ kind: 'upload', path: entry.path, url: entry.url });
    } else {
      continue;
    }
    seen.add(key);
  }
  return photos.slice(0, MAX_PHOTOS);
}

// ——— Analytics ————————————————————————————————————————————————

export const FUNNEL_EVENTS = [
  'invitation_created',
  'invitation_viewed',
  'claim_your_space_clicked',
  'space_preview_viewed',
  'claim_started',
  'verification_email_sent',
  'email_verified',
  'space_claimed',
  'listing_updated',
  'listing_published',
];

/** Events a browser may report itself; the rest are recorded by the server. */
export const CLIENT_EVENTS = ['claim_your_space_clicked', 'claim_started'];

/**
 * One analytics record. Ids only — never a token, an email address or a
 * link — so the collection can be exported without a second thought.
 */
export function analyticsEvent(name, now, { inviteId, venueId, uid, props } = {}) {
  if (!FUNNEL_EVENTS.includes(name)) throw new Error(`Unknown analytics event ${name}`);
  return {
    name,
    at: now,
    ...(inviteId ? { inviteId } : {}),
    ...(venueId ? { venueId } : {}),
    ...(uid ? { uid } : {}),
    ...(props ? { props } : {}),
  };
}

// ——— Invitations (Dibs team) ——————————————————————————————————————

/** What an invitation keeps of the listing it offers, as the team sent it. */
function sanitiseSeed(seed) {
  const fields = sanitiseListingFields(seed ?? {}, { partial: false });
  return {
    ...fields,
    amenities: fields.amenities ?? [],
    eventUses: fields.eventUses ?? [],
    hasReferencePhoto: Boolean(seed?.hasReferencePhoto),
  };
}

function ttlDays(raw) {
  if (raw == null) return INVITE_TTL_DAYS;
  const days = Number(raw);
  if (!Number.isInteger(days) || days < 1 || days > MAX_INVITE_TTL_DAYS) {
    throw new OnboardingError('invalid-input', `Expiry must be 1–${MAX_INVITE_TTL_DAYS} days.`);
  }
  return days;
}

/**
 * A new invitation for an unclaimed space. Refused while the space already
 * has a live invitation — regenerate that one instead, so there is only ever
 * one link that works.
 */
export async function createInvitation(
  store,
  { adminUid, venueId, email, seed, expiresInDays, now },
) {
  if (!isVenueId(venueId)) throw new OnboardingError('invalid-input', 'Choose a space.');
  const address = normaliseInviteEmail(email);
  if (!address) throw new OnboardingError('invalid-input', 'Enter the owner’s email address.');
  const days = ttlDays(expiresInDays);
  const cleanSeed = sanitiseSeed(seed);

  const token = newToken();
  const inviteId = inviteIdFor(token);

  await store.runTransaction(async (tx) => {
    const listing = await tx.get(listingPath(venueId));
    const live = await tx.query('invitations', [
      ['venueId', '==', venueId],
      ['status', '==', 'pending'],
    ]);
    if (listing) {
      throw new OnboardingError('claimed', 'This space has already been claimed.');
    }
    if (live.some(({ data }) => inviteState(data, now) === 'pending')) {
      throw new OnboardingError(
        'already-invited',
        'This space already has a live invitation. Regenerate or revoke it instead.',
      );
    }
    tx.set(invitePath(inviteId), {
      venueId,
      email: address,
      token,
      status: 'pending',
      seed: cleanSeed,
      createdAt: now,
      createdBy: adminUid,
      expiresAt: new Date(now.getTime() + days * 86_400_000),
    });
    tx.set(
      `analytics_events/invitation_created-${inviteId}`,
      analyticsEvent('invitation_created', now, {
        inviteId,
        venueId,
        uid: adminUid,
      }),
    );
  });

  return { inviteId, token };
}

export async function revokeInvitation(store, { adminUid, inviteId, now }) {
  await store.runTransaction(async (tx) => {
    const invite = await tx.get(invitePath(inviteId));
    if (!invite) throw new OnboardingError('invalid', 'No such invitation.');
    if (invite.status === 'redeemed') {
      throw new OnboardingError('claimed', 'This invitation has been used; the space is claimed.');
    }
    if (invite.status === 'revoked') return;
    tx.update(invitePath(inviteId), { status: 'revoked', revokedAt: now, revokedBy: adminUid });
  });
}

/**
 * Withdraws an invitation and issues a fresh link for the same space and
 * address — for a lost email, an expired link, or a leaked one.
 */
export async function regenerateInvitation(
  store,
  { adminUid, inviteId, email, expiresInDays, now },
) {
  const token = newToken();
  const nextId = inviteIdFor(token);
  const days = ttlDays(expiresInDays);

  await store.runTransaction(async (tx) => {
    const invite = await tx.get(invitePath(inviteId));
    if (!invite) throw new OnboardingError('invalid', 'No such invitation.');
    const listing = await tx.get(listingPath(invite.venueId));
    if (invite.status === 'redeemed' || listing) {
      throw new OnboardingError('claimed', 'This space has already been claimed.');
    }
    const address = email == null ? invite.email : normaliseInviteEmail(email);
    if (!address) throw new OnboardingError('invalid-input', 'Enter the owner’s email address.');

    if (invite.status !== 'revoked') {
      tx.update(invitePath(inviteId), {
        status: 'revoked',
        revokedAt: now,
        revokedBy: adminUid,
        supersededBy: nextId,
      });
    } else {
      tx.update(invitePath(inviteId), { supersededBy: nextId });
    }
    tx.set(invitePath(nextId), {
      venueId: invite.venueId,
      email: address,
      token,
      status: 'pending',
      seed: invite.seed,
      createdAt: now,
      createdBy: adminUid,
      expiresAt: new Date(now.getTime() + days * 86_400_000),
      replaces: inviteId,
    });
    tx.set(
      `analytics_events/invitation_created-${nextId}`,
      analyticsEvent('invitation_created', now, {
        inviteId: nextId,
        venueId: invite.venueId,
        uid: adminUid,
        props: { regenerated: true },
      }),
    );
  });

  return { inviteId: nextId, token };
}

// ——— The invited owner ————————————————————————————————————————

async function loadInvite(store, token) {
  if (!isWellFormedToken(token)) return { inviteId: null, invite: null };
  const inviteId = inviteIdFor(token);
  return { inviteId, invite: await store.get(invitePath(inviteId)) };
}

/**
 * What the invitation page may show: which space, and whether the link still
 * works. Never the address in full, and never anything for a bad token.
 */
export async function describeInvitation(store, { token, uid, now }) {
  const { inviteId, invite } = await loadInvite(store, token);
  const state = inviteState(invite, now);
  if (!invite) return { state: 'invalid' };
  return {
    state,
    inviteId,
    venueId: invite.venueId,
    venueName: invite.seed?.name ?? '',
    emailHint: maskEmail(invite.email),
    redeemedByYou: state === 'redeemed' && Boolean(uid) && invite.redeemedBy === uid,
  };
}

function assertClaimable(invite, now) {
  const state = inviteState(invite, now);
  if (state === 'invalid') throw new OnboardingError('invalid', MESSAGES.invalid);
  if (state === 'revoked') throw new OnboardingError('revoked', MESSAGES.revoked);
  if (state === 'redeemed') throw new OnboardingError('claimed', MESSAGES.claimed);
  if (state === 'expired') throw new OnboardingError('expired', MESSAGES.expired);
}

/**
 * Before a verification link is sent: is this the address the invitation is
 * for? Checked here so nobody is emailed a link that could never claim.
 */
export async function checkClaimEmail(store, { token, email, now }) {
  const address = normaliseInviteEmail(email);
  if (!address) throw new OnboardingError('invalid-input', 'Enter a valid email address.');
  const { inviteId, invite } = await loadInvite(store, token);
  assertClaimable(invite, now);
  if (invite.email !== address) throw wrongEmail(invite);
  const listing = await store.get(listingPath(invite.venueId));
  if (listing) throw new OnboardingError('claimed', MESSAGES.claimed);
  return { inviteId, venueId: invite.venueId, venueName: invite.seed?.name ?? '', email: address };
}

/**
 * Claims the space for the signed-in account, all in one transaction: the
 * listing is created with them as its owner, the invitation is marked used,
 * and the welcome is queued. Two people racing cannot both win — the second
 * transaction sees the first one's listing and is refused.
 *
 * Safe to retry. Calling again as the person who already claimed returns
 * the same answer and writes nothing new, so a refresh, a double-tap or a
 * dropped connection is harmless.
 *
 * `email` and `emailVerified` come from the verified ID token, never from the
 * request: the account must have proved it holds the invited address.
 */
export async function claimSpace(store, { token, uid, email, emailVerified, now }) {
  if (!uid) throw new OnboardingError('unauthenticated', 'Sign in to claim this space.');
  if (!isWellFormedToken(token)) throw new OnboardingError('invalid', MESSAGES.invalid);
  const inviteId = inviteIdFor(token);
  const address = normaliseInviteEmail(email);

  return store.runTransaction(async (tx) => {
    // Every read first: Firestore transactions require it.
    const invite = await tx.get(invitePath(inviteId));
    const listing = invite ? await tx.get(listingPath(invite.venueId)) : null;
    const record = invite ? await tx.get(`venues/${invite.venueId}`) : null;
    const notification = await tx.get(`users/${uid}/notifications/welcome`);
    const mail = await tx.get(`mail/welcome-${uid}`);

    // A retry by whoever already claimed it.
    if (invite?.status === 'redeemed' && invite.redeemedBy === uid) {
      return { venueId: invite.venueId, inviteId, alreadyClaimed: true };
    }

    assertClaimable(invite, now);
    if (!emailVerified || !address) throw new OnboardingError('unverified', MESSAGES.unverified);
    if (invite.email !== address) throw wrongEmail(invite);
    if (listing && listing.ownerId !== uid) throw new OnboardingError('claimed', MESSAGES.claimed);

    const venueId = invite.venueId;
    if (!listing) {
      const { hasReferencePhoto, ...fields } = invite.seed ?? {};
      const photos =
        teamGallery(record, venueId) ?? (hasReferencePhoto ? [{ kind: 'reference' }] : []);
      tx.set(listingPath(venueId), {
        ...fields,
        venueId,
        ownerId: uid,
        inviteId,
        claimedAt: now,
        updatedAt: now,
        referenceAvailable:
          Boolean(hasReferencePhoto) || photos.some((photo) => photo.kind === 'reference'),
        photos,
      });
    }

    tx.update(invitePath(inviteId), { status: 'redeemed', redeemedAt: now, redeemedBy: uid });

    // Once per account, however many spaces it goes on to claim.
    if (!notification) {
      tx.set(`users/${uid}/notifications/welcome`, {
        kind: 'welcome',
        venueId,
        createdAt: now,
        dismissedAt: null,
      });
    }
    if (!mail) {
      tx.set(`mail/welcome-${uid}`, {
        kind: 'welcome',
        uid,
        to: address,
        venueId,
        status: 'pending',
        attempts: 0,
        createdAt: now,
      });
    }

    tx.set(
      `analytics_events/email_verified-${inviteId}`,
      analyticsEvent('email_verified', now, {
        inviteId,
        venueId,
        uid,
      }),
    );
    tx.set(
      `analytics_events/space_claimed-${inviteId}`,
      analyticsEvent('space_claimed', now, {
        inviteId,
        venueId,
        uid,
      }),
    );

    return { venueId, inviteId, alreadyClaimed: false };
  });
}

/** How long one attempt holds the welcome email before another may try. */
const MAIL_LEASE_MS = 2 * 60 * 1000;
const MAX_MAIL_ATTEMPTS = 5;

/**
 * Takes the right to send the welcome email, or returns null if it has been
 * sent, is being sent right now, or has failed too often. The lease is what
 * stops two overlapping retries from sending it twice.
 */
export async function takeWelcomeEmail(store, { uid, now }) {
  return store.runTransaction(async (tx) => {
    const mail = await tx.get(`mail/welcome-${uid}`);
    if (!mail || mail.status === 'sent') return null;
    if ((mail.attempts ?? 0) >= MAX_MAIL_ATTEMPTS) return null;
    const leaseUntil = millis(mail.leaseUntil);
    if (mail.status === 'sending' && leaseUntil !== null && leaseUntil > now.getTime()) return null;
    tx.update(`mail/welcome-${uid}`, {
      status: 'sending',
      attempts: (mail.attempts ?? 0) + 1,
      leaseUntil: new Date(now.getTime() + MAIL_LEASE_MS),
    });
    return { to: mail.to, venueId: mail.venueId };
  });
}

export async function finishWelcomeEmail(store, { uid, sent, now }) {
  await store.update(
    `mail/welcome-${uid}`,
    sent
      ? { status: 'sent', sentAt: now, leaseUntil: null }
      : { status: 'failed', failedAt: now, leaseUntil: null },
  );
}

// ——— The owner's listing ——————————————————————————————————————

/**
 * Saves an owner's changes. Only the owner gets this far: the listing is read
 * in the transaction and its ownerId compared with the caller's verified uid.
 * Ownership itself, and the record of how it was claimed, cannot be changed
 * from here.
 *
 * Returns the upload paths that dropped out of the gallery, so the caller can
 * delete the files.
 */
export async function updateListing(store, { uid, venueId, changes, bucket, storageOrigin, now }) {
  if (!uid) throw new OnboardingError('unauthenticated', 'Sign in to edit your listing.');
  if (!isVenueId(venueId)) throw new OnboardingError('noListing', MESSAGES.noListing);
  const { photos: rawPhotos, ...rawFields } = changes ?? {};
  const fields = sanitiseListingFields(rawFields, { partial: true });

  return store.runTransaction(async (tx) => {
    const listing = await tx.get(listingPath(venueId));
    if (!listing) throw new OnboardingError('noListing', MESSAGES.noListing);
    if (listing.ownerId !== uid) throw new OnboardingError('notOwner', MESSAGES.notOwner);

    const update = { ...fields };
    let removed = [];
    if (rawPhotos !== undefined) {
      update.photos = sanitisePhotos(rawPhotos, {
        uid,
        venueId,
        bucket,
        storageOrigin,
        referenceAvailable: Boolean(listing.referenceAvailable),
        inherited: listing.photos ?? [],
      });
      removed = removedUploads(listing.photos, update.photos);
    }
    const changed = Object.keys(update).filter(
      (key) => JSON.stringify(update[key]) !== JSON.stringify(listing[key]),
    );
    if (changed.length === 0) return { changed, removed: [] };

    tx.update(listingPath(venueId), { ...update, updatedAt: now });
    tx.set(
      `analytics_events/listing_updated-${venueId}-${now.getTime()}`,
      analyticsEvent('listing_updated', now, {
        venueId,
        uid,
        // Which fields, never what they now say.
        props: { fields: changed },
      }),
    );
    return { changed, removed };
  });
}

// ——— A host adding a space of their own ——————————————————————————
//
// A signed-in host adds a venue without an invitation: they fill in a draft
// (listing_drafts/{venueId}, private to them, written by the app under the
// Firestore rules) and publishing it here turns it into the public listing.
// Nothing about a draft is public, so an unfinished venue never reaches
// organisers; only this function writes listings, so the checks below are
// the ones that hold. The option lists mirror src/lib/new-venue-model.ts;
// change both together.

export const VENUE_TYPES = {
  cafe: 'Café',
  restaurant: 'Restaurant',
  bar: 'Bar or pub',
  'event-space': 'Event space',
  coworking: 'Coworking space',
  studio: 'Studio or gallery',
  outdoor: 'Outdoor space',
  other: 'Venue',
};

export const EVENT_TYPES = [
  'Networking events',
  'Birthday parties',
  'Community meetups',
  'Workshops',
  'Corporate events',
  'Private dining',
  'Social gatherings',
  'Other',
];

export const AMENITIES = [
  'Wi-Fi',
  'Projector',
  'Sound system',
  'Accessible entrance',
  'Outdoor seating',
  'Private room',
  'Parking',
  'Restrooms',
];

export const HOSTING_OPTIONS = {
  food: ['in-house', 'outside', 'discuss'],
  drinks: ['in-house', 'outside', 'discuss'],
  pricing: ['discuss', 'hourly', 'minimum-spend', 'fixed-fee'],
};
export const ARRANGEMENTS = ['private', 'shared', 'both'];

/** Every field a draft may hold; the Firestore rules allow these and no others. */
export const DRAFT_LIMITS = {
  name: 120,
  street: 120,
  line2: 80,
  city: 60,
  state: 40,
  description: 4000,
  notes: 1000,
  contactEmail: 254,
};
export const MAX_CAPACITY = 100_000;

/** A host's venue id: ours, never a bundled venue's, so the two cannot collide. */
export function isHostVenueId(raw) {
  return typeof raw === 'string' && /^host-[a-z0-9]{12}$/.test(raw);
}

/**
 * Philadelphia ZIP codes to the neighbourhood a card shows. Approximate by
 * nature — a ZIP spans several neighbourhoods — but it is what organisers
 * browse by, and it keeps the host from having to pick one. Mirrors
 * src/lib/new-venue-model.ts.
 */
export const ZIP_NEIGHBOURHOODS = {
  19102: 'Center City',
  19103: 'Rittenhouse',
  19104: 'University City',
  19106: 'Old City',
  19107: 'Center City',
  19109: 'Center City',
  19111: 'Fox Chase',
  19114: 'Torresdale',
  19115: 'Bustleton',
  19116: 'Somerton',
  19118: 'Chestnut Hill',
  19119: 'Mount Airy',
  19120: 'Olney',
  19121: 'Brewerytown',
  19122: 'Kensington',
  19123: 'Northern Liberties',
  19124: 'Frankford',
  19125: 'Fishtown',
  19126: 'East Oak Lane',
  19127: 'Manayunk',
  19128: 'Roxborough',
  19129: 'East Falls',
  19130: 'Fairmount',
  19131: 'Wynnefield',
  19132: 'North Philadelphia',
  19133: 'Fairhill',
  19134: 'Port Richmond',
  19135: 'Tacony',
  19136: 'Holmesburg',
  19137: 'Bridesburg',
  19138: 'Germantown',
  19139: 'West Philly',
  19140: 'Hunting Park',
  19141: 'Logan',
  19142: 'Southwest Philly',
  19143: 'Cedar Park',
  19144: 'Germantown',
  19145: 'South Philly',
  19146: 'Graduate Hospital',
  19147: 'Queen Village',
  19148: 'South Philly',
  19149: 'Mayfair',
  19150: 'Cedarbrook',
  19151: 'Overbrook',
  19152: 'Rhawnhurst',
  19153: 'Eastwick',
  19154: 'Northeast Philly',
};

const STATE_ABBREVIATIONS = { pennsylvania: 'PA' };

function draftText(draft, field) {
  const raw = draft?.[field];
  return typeof raw === 'string' ? cleanText(raw) : '';
}

function choices(raw, allowed) {
  if (!Array.isArray(raw)) return [];
  return allowed.filter((option) => raw.includes(option));
}

/** The first sentence or so of the description, for the line under a card. */
export function summarise(description) {
  const flat = description.replace(/\s+/g, ' ').trim();
  const sentence = /^(.{20,}?[.!?])(\s|$)/.exec(flat)?.[1] ?? flat;
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 157).trimEnd()}…`;
}

/** "Up to 80 guests · 40 seated". */
export function capacityText(max, seated) {
  if (!max) return '';
  return seated ? `Up to ${max} guests · ${seated} seated` : `Up to ${max} guests`;
}

function capacityNumber(raw) {
  const text = typeof raw === 'number' ? String(raw) : typeof raw === 'string' ? raw.trim() : '';
  if (!text) return { value: null, empty: true };
  if (!/^\d{1,6}$/.test(text)) return { value: null, empty: false };
  const value = Number(text);
  return { value: value >= 1 && value <= MAX_CAPACITY ? value : null, empty: false };
}

/**
 * The listing a draft becomes, or every reason it cannot yet. Field errors
 * are keyed by the draft's own field names so the app can send the host to
 * the step that holds each one.
 */
export function listingFromDraft(draft, { contactEmail } = {}) {
  const errors = {};
  const text = {};
  for (const [field, max] of Object.entries(DRAFT_LIMITS)) {
    text[field] = draftText(draft, field);
    if (text[field].length > max) errors[field] = `Keep it under ${max} characters.`;
  }

  if (!text.name) errors.name = 'Add your venue’s name.';
  const venueType = typeof draft?.venueType === 'string' ? draft.venueType : '';
  if (!VENUE_TYPES[venueType]) errors.venueType = 'Choose the type of venue.';
  if (!text.street) errors.street = 'Add the street address.';
  else if (!/\d/.test(text.street)) {
    errors.street = 'Include the street number, so organisers can find the door.';
  }
  const city = text.city || 'Philadelphia';
  const state = text.state || 'Pennsylvania';
  const zip = draftText(draft, 'zip');
  if (!zip) errors.zip = 'Add the ZIP code.';
  else if (!/^\d{5}$/.test(zip)) errors.zip = 'A ZIP code is five digits.';

  if (!text.description) errors.description = 'Describe your venue for organisers.';
  else if (text.description.length < 30) {
    errors.description = 'Add a little more — a couple of sentences is plenty.';
  }
  const max = capacityNumber(draft?.maxCapacity);
  if (max.empty) errors.maxCapacity = 'Add how many guests the venue holds.';
  else if (max.value === null) errors.maxCapacity = 'Enter a number of guests.';
  const seated = capacityNumber(draft?.seatedCapacity);
  if (!seated.empty && seated.value === null) errors.seatedCapacity = 'Enter a number of seats.';
  else if (seated.value && max.value && seated.value > max.value) {
    errors.seatedCapacity = 'Seated capacity can’t be more than the maximum.';
  }

  const email = text.contactEmail ? normaliseInviteEmail(text.contactEmail) : null;
  if (text.contactEmail && !email) {
    errors.contactEmail = 'Enter a valid email address, or leave it blank.';
  }

  if (Object.keys(errors).length > 0) return { errors };

  const stateLabel = STATE_ABBREVIATIONS[state.toLowerCase()] ?? state;
  const address = [text.street, text.line2, city, `${stateLabel} ${zip}`]
    .filter(Boolean)
    .join(', ');
  const inPhiladelphia = city.toLowerCase() === 'philadelphia';
  return {
    errors: null,
    fields: {
      name: text.name,
      displayType: VENUE_TYPES[venueType],
      venueType,
      neighborhood: (inPhiladelphia && ZIP_NEIGHBOURHOODS[zip]) || city,
      purposeSummary: summarise(text.description),
      description: text.description,
      address,
      addressParts: { street: text.street, line2: text.line2, city, state, zip },
      capacity: capacityText(max.value, seated.value),
      maxCapacity: max.value,
      seatedCapacity: seated.value,
      phone: '',
      email: email ?? contactEmail ?? '',
      website: '',
      amenities: choices(draft?.amenities, AMENITIES),
      eventUses: choices(draft?.eventTypes, EVENT_TYPES),
      hosting: {
        food: choices(draft?.food, HOSTING_OPTIONS.food),
        drinks: choices(draft?.drinks, HOSTING_OPTIONS.drinks),
        arrangement: ARRANGEMENTS.includes(draft?.arrangement) ? draft.arrangement : '',
        pricing: choices(draft?.pricing, HOSTING_OPTIONS.pricing),
        notes: text.notes,
      },
    },
  };
}

/**
 * Publishes a host's draft as a live listing they own, in one transaction:
 * the listing is created with the caller as owner, and the draft is marked
 * published so it leaves their drafts and cannot be published twice.
 *
 * Safe to retry. A double-click, a refresh or a dropped connection returns
 * the listing the first call made and writes nothing more; two calls racing
 * are serialised by the transaction, and the second sees the first's work.
 *
 * `accountEmail` is the verified address on the caller's ID token, used for
 * enquiries when the host gave none of their own.
 */
export async function publishHostListing(
  store,
  { uid, venueId, accountEmail, bucket, storageOrigin, now },
) {
  if (!uid) throw new OnboardingError('unauthenticated', 'Sign in to publish your venue.');
  if (!isHostVenueId(venueId)) throw new OnboardingError('noDraft', MESSAGES.noDraft);
  const draftPath = `listing_drafts/${venueId}`;

  return store.runTransaction(async (tx) => {
    const draft = await tx.get(draftPath);
    const listing = await tx.get(listingPath(venueId));
    const record = await tx.get(`venues/${venueId}`);

    if (!draft) throw new OnboardingError('noDraft', MESSAGES.noDraft);
    if (draft.ownerId !== uid) throw new OnboardingError('notOwner', MESSAGES.notOwner);
    if (listing) {
      if (listing.ownerId === uid) return { venueId, alreadyPublished: true };
      throw new OnboardingError('claimed', 'This venue is already listed.');
    }
    if (record) throw new OnboardingError('claimed', 'This venue is already listed.');

    const { fields, errors } = listingFromDraft(draft, {
      contactEmail: normaliseInviteEmail(accountEmail) ?? '',
    });
    if (errors) {
      throw new OnboardingError('invalid-input', 'Some details need another look.', {
        fieldErrors: errors,
      });
    }
    const photos = sanitisePhotos(draft.photos ?? [], {
      uid,
      venueId,
      bucket,
      storageOrigin,
      referenceAvailable: false,
    });
    if (photos.length === 0) {
      throw new OnboardingError('invalid-input', 'Add at least one photo before publishing.', {
        fieldErrors: { photos: 'Add at least one photo.' },
      });
    }

    tx.set(listingPath(venueId), {
      ...fields,
      venueId,
      ownerId: uid,
      origin: 'host',
      claimedAt: now,
      publishedAt: now,
      updatedAt: now,
      referenceAvailable: false,
      photos,
    });
    tx.update(draftPath, { status: 'published', publishedAt: now });
    tx.set(
      `analytics_events/listing_published-${venueId}`,
      analyticsEvent('listing_published', now, { venueId, uid }),
    );
    return { venueId, alreadyPublished: false };
  });
}
