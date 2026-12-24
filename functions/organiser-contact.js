/**
 * A space owner reaching out to an event organiser from the organiser's
 * profile, with no event attached.
 *
 * Every rule lives here, apart from Firebase, so `npm test` covers it; index.js
 * supplies Firestore (through the same store view as onboarding.js), Auth and
 * the email. Clients can never create one of these conversations themselves:
 * the Firestore rules let only an organiser open a thread, so this is the one
 * door, and it checks on every call that
 *
 *   - the caller is signed in and is not writing to themselves;
 *   - the caller owns the space they are writing on behalf of;
 *   - the organiser has opted in to being discovered — for a new
 *     conversation only. Turning discovery off stops new enquiries; it never
 *     cuts off a conversation that has already started.
 *
 * The organiser's email address is read on the server to notify them and is
 * never returned to the caller.
 */

import { escapeHtml, SITE_ORIGIN } from './sign-in-email.js';
import { renderCard } from './onboarding-email.js';

export const MESSAGE_MAX = 2000;

export class ContactError extends Error {
  constructor(reason, message) {
    super(message);
    this.name = 'ContactError';
    this.reason = reason;
  }
}

const UID = /^[A-Za-z0-9_-]{1,128}$/;
const VENUE_ID = /^[A-Za-z0-9_-]{1,128}$/;

/**
 * One conversation per space, owner and organiser: writing again from the
 * same space carries on where it left off rather than opening a second
 * thread. The id is derived, so two quick sends cannot race into two.
 */
export function profileThreadId(venueId, ownerId, organiserId) {
  return `profile_${venueId}_${ownerId}_${organiserId}`;
}

/** The checks that need no reads. Returns the trimmed message. */
export function checkContactRequest({ uid, organiserId, venueId, message }) {
  if (!uid) throw new ContactError('unauthenticated', 'Sign in to message an organiser.');
  if (typeof organiserId !== 'string' || !UID.test(organiserId)) {
    throw new ContactError('invalid-input', 'That organiser couldn’t be found.');
  }
  if (organiserId === uid) {
    throw new ContactError('invalid-input', 'You can’t message yourself.');
  }
  if (typeof venueId !== 'string' || !VENUE_ID.test(venueId)) {
    throw new ContactError('invalid-input', 'Choose which space you’re writing about.');
  }
  const body = typeof message === 'string' ? message.trim() : '';
  if (!body) throw new ContactError('invalid-input', 'Write a message first.');
  if (body.length > MESSAGE_MAX) {
    throw new ContactError('invalid-input', `Keep it under ${MESSAGE_MAX} characters.`);
  }
  return body;
}

/**
 * Opens (or continues) the conversation and adds the owner's message, in one
 * transaction. Returns the thread id and whether it was new, so the caller
 * knows whether to email the organiser.
 */
export async function contactOrganiser(
  store,
  { uid, ownerFallbackName, organiserId, venueId, message, messageId, now },
) {
  const body = checkContactRequest({ uid, organiserId, venueId, message });
  const threadId = profileThreadId(venueId, uid, organiserId);
  const threadPath = `threads/${threadId}`;

  return store.runTransaction(async (tx) => {
    const listing = await tx.get(`listings/${venueId}`);
    const organiser = await tx.get(`users/${organiserId}`);
    const owner = await tx.get(`users/${uid}`);
    const existing = await tx.get(threadPath);

    if (!listing || listing.ownerId !== uid) {
      throw new ContactError('forbidden', 'You can only write on behalf of a space you manage.');
    }
    if (!organiser) throw new ContactError('not-found', 'That organiser couldn’t be found.');
    if (!existing && organiser.discoverable !== true) {
      throw new ContactError(
        'forbidden',
        'This organiser isn’t taking messages from their profile right now.',
      );
    }

    const ownerName = clean(owner?.name) || clean(ownerFallbackName) || 'A space owner';
    const organiserName = clean(organiser.name) || 'Organiser';
    const spaceName = clean(listing.name) || 'a space';

    if (existing) {
      tx.update(threadPath, { lastMessage: body, updatedAt: now });
    } else {
      tx.set(threadPath, {
        origin: 'profile',
        spaceId: venueId,
        spaceName,
        spaceEmoji: '🏠',
        organizerId: organiserId,
        organizerName: organiserName,
        ownerId: uid,
        ownerName,
        participantIds: [organiserId, uid],
        status: 'new',
        lastMessage: body,
        createdAt: now,
        updatedAt: now,
      });
    }
    tx.set(`${threadPath}/messages/${messageId}`, {
      body,
      authorId: uid,
      authorName: ownerName,
      sentAt: now,
    });

    return { threadId, created: !existing, ownerName, spaceName, organiserName, body };
  });
}

function clean(value) {
  return typeof value === 'string' ? value.trim().slice(0, 120) : '';
}

/** Where the organiser reads and replies. */
export const ORGANISER_MESSAGES_PATH = '/messages';

/**
 * Tells the organiser a space owner has written. The owner's words are
 * quoted, escaped, so the organiser can judge it before opening Dibs; nothing
 * about the owner beyond their name and their space is included.
 */
export function renderOrganiserEnquiryEmail({
  ownerName,
  spaceName,
  organiserName,
  message,
  origin = SITE_ORIGIN,
}) {
  const href = `${origin}${ORGANISER_MESSAGES_PATH}`;
  const subject = `${ownerName} from ${spaceName} would like to host your events`;
  const greeting = organiserName && organiserName !== 'Organiser' ? `Hi ${organiserName},` : 'Hi,';
  const quoted = escapeHtml(message).replace(/\n/g, '<br>');
  const html = renderCard({
    title: 'A space owner wrote to you',
    preheader: `${ownerName} from ${spaceName} found your profile on Dibs.`,
    paragraphs: [
      greeting,
      {
        html: `<strong style="font-weight:600;">${escapeHtml(ownerName)}</strong> from <strong style="font-weight:600;">${escapeHtml(
          spaceName,
        )}</strong> found your organiser profile on Dibs and sent you a message:`,
      },
      {
        html: `<span style="display:block;padding:12px 16px;border-left:3px solid #e9e9e9;color:#3a3a3a;">${quoted}</span>`,
      },
      'Reply on Dibs to keep the conversation going.',
    ],
    button: { href, label: 'Read and reply' },
    fineprint:
      'You’re getting this because your profile is discoverable by space owners. You can turn that off at any time from your profile.',
    footer: 'Sent by Dibs because a space owner messaged you.',
  });
  const text = [
    'A space owner wrote to you',
    '',
    greeting,
    '',
    `${ownerName} from ${spaceName} found your organiser profile on Dibs and sent you a message:`,
    '',
    message,
    '',
    `Read and reply: ${href}`,
    '',
    'You’re getting this because your profile is discoverable by space owners.',
    'You can turn that off at any time from your profile.',
    '',
    '— Dibs, godibz.com',
  ].join('\n');
  return { subject, html, text };
}
