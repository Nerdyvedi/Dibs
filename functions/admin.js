/**
 * The internal admin portal's rules: who may use it, and the venue, invitation
 * and account views it is given. Kept apart from Firebase, like
 * onboarding.js, so it is tested without an emulator (admin.test.js).
 *
 * Who may use it is a list of at most two email addresses kept in backend
 * configuration (the ADMIN_EMAILS secret; see docs/firebase-setup.md), and it
 * is checked on every admin request against the caller's verified ID token.
 * Nothing the browser shows or hides decides anything here.
 *
 * Invitations reuse onboarding.js as they are: creating, revoking and
 * regenerating one is the same transaction the team tool runs, and an
 * invitation is still consumed only by claimSpace, after a successful claim.
 */

import { Buffer } from 'node:buffer';
import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';

import {
  inviteState,
  isVenueId,
  millis,
  normaliseInviteEmail,
  OnboardingError,
  sanitiseListingFields,
} from './onboarding.js';

/** The portal is for two people. A longer list is a mistake, so it fails closed. */
export const MAX_ADMINS = 2;

// ——— Who may use the portal ————————————————————————————————————

/**
 * The allowlist from configuration: comma- or space-separated addresses.
 * Null when it is empty, holds an address that isn't one, or names more than
 * MAX_ADMINS — and null lets nobody in.
 */
export function parseAdminEmails(raw) {
  if (typeof raw !== 'string') return null;
  const parts = raw.split(/[\s,;]+/).filter(Boolean);
  const emails = [];
  for (const part of parts) {
    const email = normaliseInviteEmail(part);
    if (!email) return null;
    if (!emails.includes(email)) emails.push(email);
  }
  if (emails.length === 0 || emails.length > MAX_ADMINS) return null;
  return emails;
}

const FORBIDDEN = 'This account isn’t authorised to use the Dibs admin portal.';

/**
 * The caller, if they may use the portal; otherwise a refusal. `auth` is the
 * callable request's auth context, so the email and its verification come
 * from the ID token Firebase verified — never from the request body.
 */
export function authoriseAdmin(auth, allowlist) {
  if (!auth?.uid) throw new OnboardingError('unauthenticated', 'Sign in to continue.');
  if (!allowlist) throw new OnboardingError('forbidden', FORBIDDEN);
  const email = normaliseInviteEmail(auth.token?.email);
  if (!email || auth.token?.email_verified !== true || !allowlist.includes(email)) {
    throw new OnboardingError('forbidden', FORBIDDEN);
  }
  return { uid: auth.uid, email };
}

// ——— Venues ————————————————————————————————————————————————

/**
 * venues/{venueId}: Dibs' own record of a venue. Either a venue the team
 * created here, or the team's corrections to one of the bundled research
 * listings (src/data/venues.json), laid over it on the public site.
 *
 * The fields are the listing fields owners edit, with the same limits, so a
 * venue's record, its invitation seed and its owner's listing all agree on
 * shape. It is public, so it holds only what the listing shows — never who
 * wrote it.
 */
function venuePath(venueId) {
  return `venues/${venueId}`;
}

export function slugify(name) {
  return String(name)
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/, '');
}

/**
 * A readable id with a random tail, so a new venue can never take the id of
 * one in the bundled catalogue, which this side of the app does not hold.
 */
export function newVenueId(name, tail = randomBytes(3).toString('hex')) {
  const slug = slugify(name) || 'venue';
  const id = `${slug}-${tail}`;
  if (!isVenueId(id)) throw new Error(`generated an invalid venue id ${id}`);
  return id;
}

/** A list left out of a save is left as it was; a new venue starts with none. */
function venueFields(fields, { creating }) {
  const clean = sanitiseListingFields(fields, { partial: false });
  return creating
    ? { ...clean, amenities: clean.amenities ?? [], eventUses: clean.eventUses ?? [] }
    : clean;
}

export const MAX_VENUE_PHOTOS = 12;

/** Where the team's photos for a venue are stored. */
export function venuePhotoPrefix(venueId) {
  return `venue-photos/${venueId}/`;
}

/**
 * A venue's gallery, cover first: the bundled reference photograph, or photos
 * uploaded through the portal for this venue — never a URL from elsewhere,
 * so a listing can only show what was uploaded for it.
 */
export function sanitiseVenuePhotos(raw, { venueId, bucket, storageOrigin }) {
  if (!Array.isArray(raw)) throw new OnboardingError('invalid-input', 'Photos must be a list.');
  if (raw.length > MAX_VENUE_PHOTOS) {
    throw new OnboardingError('invalid-input', `A venue can have up to ${MAX_VENUE_PHOTOS} photos.`);
  }
  const prefix = venuePhotoPrefix(venueId);
  const seen = new Set();
  return raw.map((entry) => {
    const key = entry?.kind === 'reference' ? 'reference' : entry?.path;
    if (seen.has(key)) throw new OnboardingError('invalid-input', 'A photo appears twice.');
    seen.add(key);
    if (entry?.kind === 'reference') return { kind: 'reference' };
    const name = typeof entry?.path === 'string' ? entry.path.slice(prefix.length) : '';
    const expected = `${storageOrigin}/v0/b/${bucket}/o/${encodeURIComponent(entry?.path ?? '')}?`;
    if (
      entry?.kind !== 'upload' ||
      !entry.path.startsWith(prefix) ||
      !/^[A-Za-z0-9_-]{1,64}\.jpg$/.test(name) ||
      typeof entry.url !== 'string' ||
      !entry.url.startsWith(expected) ||
      entry.url.length > 1000
    ) {
      throw new OnboardingError('invalid-input', 'One of the photos wasn’t uploaded for this venue.');
    }
    return { kind: 'upload', path: entry.path, url: entry.url };
  });
}

/** JPEG only: the portal compresses every photo to one before sending it. */
export const MAX_PHOTO_BYTES = 4 * 1024 * 1024;

export function checkPhotoBytes(bytes) {
  if (!bytes || bytes.length === 0) throw new OnboardingError('invalid-input', 'That photo is empty.');
  if (bytes.length > MAX_PHOTO_BYTES) {
    throw new OnboardingError('invalid-input', 'That photo is too large. Try one under 4 MB.');
  }
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff)) {
    throw new OnboardingError('invalid-input', 'That file isn’t a JPEG photo.');
  }
}

function assertVenueId(venueId) {
  if (!isVenueId(venueId)) throw new OnboardingError('noListing', 'That venue doesn’t exist.');
}

/**
 * Creates a venue (no venueId) or saves the team's version of one. The whole
 * form is sent each time, so a save is complete rather than a patch. Photos
 * are optional: left out, the gallery is untouched. Returns which fields
 * changed, for the audit log.
 */
export async function saveVenue(store, { venueId, fields, photos, bucket, storageOrigin, now }) {
  const creating = venueId == null || venueId === '';
  if (!creating) assertVenueId(venueId);
  const record = venueFields(fields, { creating });
  const id = creating ? newVenueId(record.name) : venueId;
  if (photos !== undefined) {
    record.photos = sanitiseVenuePhotos(photos, { venueId: id, bucket, storageOrigin });
  }

  const changed = await store.runTransaction(async (tx) => {
    const existing = await tx.get(venuePath(id));
    if (creating && existing) {
      throw new OnboardingError('invalid-input', 'Couldn’t create the venue. Try again.');
    }
    tx.set(venuePath(id), {
      ...(existing ?? {}),
      ...record,
      origin: existing?.origin ?? (creating ? 'admin' : 'catalogue'),
      archived: existing?.archived === true,
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
    return Object.keys(record).filter(
      (key) => JSON.stringify(record[key]) !== JSON.stringify(existing?.[key]),
    );
  });

  return { venueId: id, created: creating, changed };
}

/**
 * Archiving takes a venue off the public site without losing it; restoring
 * puts it back. Works for bundled venues too, whose record may hold nothing
 * else.
 */
export async function setVenueArchived(store, { venueId, archived, now }) {
  assertVenueId(venueId);
  await store.runTransaction(async (tx) => {
    const existing = await tx.get(venuePath(venueId));
    tx.set(venuePath(venueId), {
      ...(existing ?? {}),
      origin: existing?.origin ?? 'catalogue',
      archived: Boolean(archived),
      createdAt: existing?.createdAt ?? now,
      updatedAt: now,
    });
  });
  return { venueId, archived: Boolean(archived) };
}

const RECORD_FIELDS = [
  'name',
  'displayType',
  'neighborhood',
  'purposeSummary',
  'description',
  'address',
  'capacity',
  'phone',
  'email',
  'website',
  'amenities',
  'eventUses',
];

/**
 * A record as the portal reads it: only the fields it actually holds, so a
 * bundled venue that was only archived is not blanked by its record.
 */
export function venueRecordRow(id, data) {
  const fields = {};
  for (const key of RECORD_FIELDS) if (key in data) fields[key] = data[key];
  return {
    id,
    origin: data.origin === 'admin' ? 'admin' : 'catalogue',
    archived: data.archived === true,
    fields,
    photos: Array.isArray(data.photos) ? data.photos : null,
    createdAt: millis(data.createdAt),
    updatedAt: millis(data.updatedAt),
  };
}

// ——— Invitations ——————————————————————————————————————————————

/**
 * One invitation as the portal lists it. Its status is worked out the same
 * way the claim works it out. The link is given only while it still works,
 * so nobody copies a dead one.
 */
export function invitationRow(id, invite, now, linkFor) {
  const status = inviteState(invite, now);
  return {
    id,
    venueId: invite.venueId ?? '',
    venueName: invite.seed?.name ?? invite.venueId ?? '',
    email: invite.email ?? '',
    status,
    createdAt: millis(invite.createdAt),
    expiresAt: millis(invite.expiresAt),
    redeemedAt: millis(invite.redeemedAt),
    revokedAt: millis(invite.revokedAt),
    supersededBy: typeof invite.supersededBy === 'string' ? invite.supersededBy : null,
    replaces: typeof invite.replaces === 'string' ? invite.replaces : null,
    link: status === 'pending' && invite.token ? linkFor(invite.token) : null,
    lastSend: sendRow(invite.lastSend),
    sendCount: Array.isArray(invite.sends) ? invite.sends.length : 0,
  };
}

function sendRow(send) {
  if (!send || typeof send !== 'object') return null;
  return {
    to: text(send.to),
    name: text(send.name),
    subject: text(send.subject),
    // What became of it once it left: a delivery report from Resend, when
    // one has come, says more than "accepted".
    status: DELIVERY_STATUSES.includes(send.delivery)
      ? send.delivery
      : SEND_STATUSES.includes(send.status)
        ? send.status
        : 'failed',
    at: millis(send.at),
    deliveryAt: millis(send.deliveryAt),
  };
}

// ——— Invitation emails ——————————————————————————————————————————

/**
 * What became of one email: accepted by the mail provider, refused, or —
 * under the emulators — written to the log instead of sent.
 */
export const SEND_STATUSES = ['sent', 'failed', 'logged'];

/**
 * What the mail provider later reported about an email it accepted, from its
 * webhooks: delivered to the recipient's server, bounced, marked as spam by
 * the recipient, or held up and still being retried.
 */
export const DELIVERY_STATUSES = ['delivered', 'bounced', 'complained', 'delayed'];

/** How long one attempt holds its send key before a retry may take it. */
export const INVITE_SEND_LEASE_MS = 2 * 60 * 1000;

/** A send key is made by the composer, once per attempt: random and opaque. */
export function isSendKey(raw) {
  return typeof raw === 'string' && /^[A-Za-z0-9_-]{16,64}$/.test(raw);
}

/**
 * Takes the right to send for this attempt, so repeated clicks, a retried
 * request or two open tabs send one email, not several. Returns null to go
 * ahead; the earlier result when this attempt has already been sent; and
 * refuses while another request holds it.
 */
export async function takeInvitationSend(store, { path, by, now }) {
  return store.runTransaction(async (tx) => {
    const held = await tx.get(path);
    if (held?.status === 'sent' || held?.status === 'logged') return held.result ?? {};
    const leaseUntil = millis(held?.leaseUntil);
    if (held?.status === 'sending' && leaseUntil !== null && leaseUntil > now.getTime()) {
      throw new OnboardingError('in-progress', 'This invitation is already being sent.');
    }
    tx.set(path, {
      kind: 'invitation',
      status: 'sending',
      by,
      attempts: (held?.attempts ?? 0) + 1,
      createdAt: held?.createdAt ?? now,
      leaseUntil: new Date(now.getTime() + INVITE_SEND_LEASE_MS),
    });
    return null;
  });
}

/** Releases the send key, keeping the result for any repeat of the same attempt. */
export async function finishInvitationSend(store, { path, status, result, now }) {
  await store.update(path, {
    status,
    finishedAt: now,
    leaseUntil: null,
    ...(result ? { result } : {}),
  });
}

/** Most sends an invitation keeps a record of; the oldest drop off. */
export const MAX_SEND_RECORDS = 20;

/**
 * Records one email on the invitation it carried: to whom, when, and what
 * became of it. Never the body or the link.
 */
export async function recordInvitationSend(store, { inviteId, send }) {
  const path = `invitations/${inviteId}`;
  await store.runTransaction(async (tx) => {
    const invite = await tx.get(path);
    if (!invite) return;
    const sends = [...(Array.isArray(invite.sends) ? invite.sends : []), send].slice(-MAX_SEND_RECORDS);
    tx.update(path, { sends, lastSend: send, providerIds: providerIdsOf(sends) });
  });
}

/**
 * The provider ids of the sends kept, so a delivery report can find its
 * invitation with one array-contains query.
 */
function providerIdsOf(sends) {
  return sends.map((send) => send?.providerId).filter((id) => typeof id === 'string' && id);
}

// ——— Delivery reports (Resend webhooks) ——————————————————————————

/** Resend's event types, and the delivery status each one records. */
const RESEND_EVENTS = {
  'email.delivered': 'delivered',
  'email.bounced': 'bounced',
  'email.complained': 'complained',
  'email.delivery_delayed': 'delayed',
};

/**
 * How final each report is. Webhooks can arrive out of order and more than
 * once, so a report only replaces one that is no more final: a late "delayed"
 * never hides a delivery, and a complaint, which follows a delivery, wins.
 */
const DELIVERY_RANK = { delayed: 1, delivered: 2, bounced: 2, complained: 3 };

/** How far a webhook's timestamp may be from now before it is refused as a replay. */
export const WEBHOOK_TOLERANCE_MS = 5 * 60 * 1000;

/**
 * Checks a webhook against its Svix signature, as Resend signs them: an
 * HMAC-SHA256, keyed by the endpoint's signing secret (`whsec_` and base64),
 * over `id.timestamp.body`. The signature header may carry several
 * space-separated `v1,<base64>` signatures while the secret is rotated; any
 * one of them will do. The body must be the raw bytes as they arrived.
 */
export function verifyWebhook({ secret, headers, body, now }) {
  const id = headerValue(headers, 'svix-id');
  const timestamp = headerValue(headers, 'svix-timestamp');
  const signatures = headerValue(headers, 'svix-signature');
  if (!id || !timestamp || !signatures || typeof secret !== 'string' || !secret) return false;
  if (!/^\d+$/.test(timestamp)) return false;
  if (Math.abs(now.getTime() - Number(timestamp) * 1000) > WEBHOOK_TOLERANCE_MS) return false;

  const key = Buffer.from(secret.replace(/^whsec_/, ''), 'base64');
  if (key.length === 0) return false;
  const payload = Buffer.isBuffer(body) ? body : Buffer.from(String(body ?? ''), 'utf8');
  const expected = createHmac('sha256', key)
    .update(`${id}.${timestamp}.`)
    .update(payload)
    .digest();

  return signatures.split(' ').some((entry) => {
    const [version, signature] = entry.split(',');
    if (version !== 'v1' || !signature) return false;
    const given = Buffer.from(signature, 'base64');
    return given.length === expected.length && timingSafeEqual(given, expected);
  });
}

function headerValue(headers, name) {
  const value = headers?.[name];
  return typeof value === 'string' ? value : Array.isArray(value) ? value[0] : '';
}

/**
 * The delivery report in a Resend webhook, or null for any other event (or
 * one this can't read). Its time is when Resend says it happened.
 */
export function readDeliveryEvent(payload) {
  const delivery = RESEND_EVENTS[payload?.type];
  const providerId = payload?.data?.email_id;
  if (!delivery || typeof providerId !== 'string' || !providerId) return null;
  const at = new Date(payload.created_at);
  if (Number.isNaN(at.getTime())) return null;
  const bounceType = payload.data.bounce?.type;
  return {
    providerId,
    delivery,
    at,
    ...(delivery === 'bounced' && typeof bounceType === 'string' ? { bounceType: bounceType.slice(0, 40) } : {}),
  };
}

/** Whether a report should replace what a send already records. */
export function supersedesDelivery(send, event) {
  if (!DELIVERY_STATUSES.includes(send?.delivery)) return true;
  const was = DELIVERY_RANK[send.delivery];
  const now = DELIVERY_RANK[event.delivery];
  if (now !== was) return now > was;
  const recorded = millis(send.deliveryAt);
  return recorded === null || event.at.getTime() > recorded;
}

/** One send with a report applied: its status and time, and a bounce's kind. */
function withDelivery(send, event) {
  const rest = { ...send };
  delete rest.bounceType;
  return {
    ...rest,
    delivery: event.delivery,
    deliveryAt: event.at,
    ...(event.bounceType ? { bounceType: event.bounceType } : {}),
  };
}

/**
 * What a report changes on an invitation: the send it is about, and lastSend
 * when that is the same email. Null when the invitation holds no such send,
 * or already holds a report at least as final.
 */
export function deliveryUpdate(invite, event) {
  const sends = Array.isArray(invite?.sends) ? invite.sends : [];
  const index = sends.findIndex((send) => send?.providerId === event.providerId);
  if (index === -1 || !supersedesDelivery(sends[index], event)) return null;
  const updated = withDelivery(sends[index], event);
  const next = sends.map((send, i) => (i === index ? updated : send));
  const update = { sends: next };
  if (invite.lastSend?.providerId === event.providerId) update.lastSend = withDelivery(invite.lastSend, event);
  return update;
}

/**
 * Records a delivery report on the invitation whose email it is about.
 * Returns what happened, for the log: recorded, stale (an earlier or more
 * final report is already there), or unmatched — sign-in emails go through
 * the same Resend account and have no invitation.
 */
export async function recordDeliveryEvent(store, event) {
  return store.runTransaction(async (tx) => {
    const matches = await tx.query('invitations', [['providerIds', 'array-contains', event.providerId]]);
    if (matches.length === 0) return 'unmatched';
    const updates = matches
      .map(({ id, data }) => [`invitations/${id}`, deliveryUpdate(data, event)])
      .filter(([, update]) => update);
    for (const [path, update] of updates) tx.update(path, update);
    return updates.length > 0 ? 'recorded' : 'stale';
  });
}

// ——— Accounts and the dashboard ————————————————————————————————

/**
 * What an account is to Dibs. An admin is on the allowlist; a venue owner has
 * claimed a space; everyone else who has signed up is an organiser.
 */
export function accountRole({ email, ownsVenues, allowlist }) {
  const address = normaliseInviteEmail(email);
  if (address && allowlist?.includes(address)) return 'admin';
  if (ownsVenues) return 'owner';
  return 'organiser';
}

/**
 * Accounts as the portal lists them. `users` are Firebase Auth records
 * (uid, email, displayName, metadata, disabled); `profiles` are users/{uid}
 * documents, which email-link accounts may not have; `listings` are claimed
 * spaces; `events` and `enquiries` are counted per organiser.
 */
export function accountRows(users, listings, allowlist, extra = {}) {
  const owned = new Map();
  for (const { id, data } of listings) {
    if (!data.ownerId) continue;
    owned.set(data.ownerId, [...(owned.get(data.ownerId) ?? []), id]);
  }
  const profiles = new Map((extra.profiles ?? []).map(({ id, data }) => [id, data]));
  const tally = (rows, key) => {
    const counts = new Map();
    for (const row of rows ?? []) counts.set(row[key], (counts.get(row[key]) ?? 0) + 1);
    return counts;
  };
  const eventCounts = tally(extra.events, 'organizerId');
  const enquiryCounts = tally(extra.enquiries, 'organizerId');

  return users
    .map((user) => {
      const venues = owned.get(user.uid) ?? [];
      const profile = profiles.get(user.uid) ?? {};
      return {
        uid: user.uid,
        email: user.email ?? '',
        name: text(profile.name) || user.displayName || '',
        bio: text(profile.bio),
        city: text(profile.city),
        instagram: text(profile.instagram),
        role: accountRole({ email: user.email, ownsVenues: venues.length > 0, allowlist }),
        venues,
        events: eventCounts.get(user.uid) ?? 0,
        enquiries: enquiryCounts.get(user.uid) ?? 0,
        createdAt: user.metadata?.creationTime ? Date.parse(user.metadata.creationTime) : null,
        lastSignInAt: user.metadata?.lastSignInTime
          ? Date.parse(user.metadata.lastSignInTime)
          : null,
        suspended: Boolean(user.disabled),
      };
    })
    .sort((a, b) => (b.createdAt ?? 0) - (a.createdAt ?? 0));
}

function text(value) {
  return typeof value === 'string' ? value : '';
}

/** An event as the portal lists it. */
export function eventRow(id, data) {
  return {
    id,
    title: text(data.title),
    description: text(data.description),
    organizerId: text(data.organizerId),
    organizerName: text(data.organizerName),
    venueId: text(data.venueId) || null,
    venueName: text(data.venueName) || null,
    kind: text(data.kind) || null,
    stage: text(data.stage) || 'posted',
    visibility: data.visibility === 'invite' ? 'invite' : 'public',
    dateISO: text(data.dateISO),
    time: text(data.time),
    neighbourhood: text(data.neighbourhood),
    capacity: typeof data.capacity === 'number' ? data.capacity : null,
    threadId: text(data.threadId) || null,
    createdAt: millis(data.createdAt),
  };
}

/**
 * An enquiry: either an organiser's request to a venue (a thread), or a
 * request to the Dibs team to plan an event (a concierge request). Both are
 * an organiser asking about an event; the portal lists them together.
 */
export function threadEnquiryRow(id, data) {
  const request = data.request && typeof data.request === 'object' ? data.request : {};
  return {
    id,
    kind: 'venue',
    organizerId: text(data.organizerId),
    organizerName: text(data.organizerName),
    venueId: text(data.spaceId) || null,
    venueName: text(data.spaceName) || null,
    eventId: text(data.eventId) || null,
    title: text(request.title) || text(data.lastMessage),
    date: text(request.dateISO) || text(request.date),
    headcount: text(request.headcount),
    status: text(data.status) || 'new',
    updatedAt: millis(data.updatedAt),
  };
}

export function conciergeEnquiryRow(id, data) {
  return {
    id,
    kind: 'concierge',
    organizerId: text(data.organizerId),
    organizerName: text(data.organizerName),
    venueId: null,
    venueName: null,
    eventId: null,
    title: text(data.occasion),
    date: text(data.dateISO),
    headcount: typeof data.headcount === 'number' ? String(data.headcount) : '',
    status: text(data.status) || 'submitted',
    updatedAt: millis(data.updatedAt) ?? millis(data.createdAt),
  };
}

/**
 * The counts the dashboard shows that only the server can see. Venue totals
 * are worked out beside the catalogue, which ships with the site.
 */
export function overviewCounts({ invitations, accounts, events, enquiries, now }) {
  return {
    activeInvitations: invitations.filter(({ data }) => inviteState(data, now) === 'pending')
      .length,
    registeredOrganisers: accounts.filter((account) => account.role === 'organiser').length,
    eventsCreated: events,
    eventEnquiries: enquiries,
  };
}

// ——— Accounts ————————————————————————————————————————————————

/**
 * Whether an account may be suspended. Never an admin on the allowlist —
 * least of all yourself — so the portal cannot lock out the two people who
 * run it.
 */
export function assertSuspendable({ target, admin, allowlist }) {
  if (!target) throw new OnboardingError('invalid', 'No such account.');
  const email = normaliseInviteEmail(target.email);
  if (target.uid === admin.uid || (email && allowlist.includes(email))) {
    throw new OnboardingError('forbidden', 'Admin accounts can’t be suspended here.');
  }
}

// ——— The audit log ————————————————————————————————————————————

export const AUDIT_ACTIONS = [
  'venue.create',
  'venue.update',
  'venue.archive',
  'venue.restore',
  'venue.photo_upload',
  'invitation.create',
  'invitation.revoke',
  'invitation.regenerate',
  'invitation.email',
  'account.suspend',
  'account.reactivate',
];

/**
 * One administrative action: who, what, to which thing, and when. Written by
 * the functions only; never a token or an invitation link.
 */
export function auditEntry({ action, admin, target, summary = '', details, now }) {
  if (!AUDIT_ACTIONS.includes(action)) throw new Error(`Unknown audit action ${action}`);
  return {
    action,
    actorUid: admin.uid,
    actorEmail: admin.email,
    targetType: target.type,
    targetId: target.id,
    summary: String(summary).slice(0, 300),
    ...(details ? { details } : {}),
    at: now,
  };
}

export function auditRow(id, data) {
  return {
    id,
    action: text(data.action),
    actorEmail: text(data.actorEmail),
    targetType: text(data.targetType),
    targetId: text(data.targetId),
    summary: text(data.summary),
    details: data.details ?? null,
    at: millis(data.at),
  };
}
