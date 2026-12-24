/**
 * The admin portal's rules: the allowlist, venue records, and the rows and
 * counts it is shown. Invitations themselves are covered by
 * onboarding.test.js; here is only what the portal adds.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  accountRole,
  accountRows,
  assertSuspendable,
  auditEntry,
  authoriseAdmin,
  checkOrganiserMessage,
  checkPhotoBytes,
  organiserInvitationRecord,
  organiserInvitationRow,
  conciergeEnquiryRow,
  eventRow,
  finishInvitationSend,
  isSendKey,
  MAX_SEND_RECORDS,
  recordInvitationSend,
  setVenueArchived,
  takeInvitationSend,
  threadEnquiryRow,
  invitationRow,
  newVenueId,
  overviewCounts,
  parseAdminEmails,
  saveVenue,
  slugify,
  venueRecordRow,
} from './admin.js';
import { OnboardingError } from './onboarding.js';

const T0 = new Date('2026-12-19T12:00:00Z');
const DAY = 86_400_000;

function memoryStore() {
  const docs = new Map();
  let queue = Promise.resolve();
  return {
    docs,
    async update(path, data) {
      docs.set(path, { ...docs.get(path), ...structuredClone(data) });
    },
    runTransaction(fn) {
      const run = queue.then(async () => {
        const writes = [];
        const tx = {
          get: async (path) => {
            if (writes.length) throw new Error('Firestore transactions read before they write');
            return structuredClone(docs.get(path)) ?? null;
          },
          set: (path, data) => writes.push(() => docs.set(path, structuredClone(data))),
          update: (path, data) =>
            writes.push(() => docs.set(path, { ...docs.get(path), ...structuredClone(data) })),
        };
        const result = await fn(tx);
        for (const write of writes) write();
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}

const ADMINS = ['first@dibs.example', 'second@dibs.example'];
const token = (email, verified = true) => ({ uid: 'u1', token: { email, email_verified: verified } });

function refuses(fn, reason) {
  assert.throws(fn, (error) => {
    assert.ok(error instanceof OnboardingError, `expected OnboardingError, got ${error}`);
    assert.equal(error.reason, reason);
    return true;
  });
}

describe('the admin allowlist', () => {
  it('reads up to two addresses, normalised', () => {
    assert.deepEqual(parseAdminEmails(' First@Dibs.example, second@dibs.example '), ADMINS);
    assert.deepEqual(parseAdminEmails('first@dibs.example'), ['first@dibs.example']);
    assert.deepEqual(parseAdminEmails('a@x.example a@x.example'), ['a@x.example']);
  });

  it('fails closed when it is empty, malformed or longer than two', () => {
    assert.equal(parseAdminEmails(''), null);
    assert.equal(parseAdminEmails(undefined), null);
    assert.equal(parseAdminEmails('first@dibs.example, not-an-address'), null);
    assert.equal(parseAdminEmails('a@x.example,b@x.example,c@x.example'), null);
  });

  it('lets in a verified address on the list, whatever its case', () => {
    assert.deepEqual(authoriseAdmin(token('Second@Dibs.example'), ADMINS), {
      uid: 'u1',
      email: 'second@dibs.example',
    });
  });

  it('refuses anyone signed out, unverified, or not on the list', () => {
    refuses(() => authoriseAdmin(null, ADMINS), 'unauthenticated');
    refuses(() => authoriseAdmin(token('first@dibs.example', false), ADMINS), 'forbidden');
    refuses(() => authoriseAdmin(token('someone@else.example'), ADMINS), 'forbidden');
    refuses(() => authoriseAdmin({ uid: 'u1', token: {} }, ADMINS), 'forbidden');
  });

  it('refuses everyone when the list is misconfigured', () => {
    refuses(() => authoriseAdmin(token('first@dibs.example'), null), 'forbidden');
  });

  it('never trusts a claim of being an admin in place of the list', () => {
    const forged = { uid: 'u1', token: { email: 'x@y.example', email_verified: true, admin: true } };
    refuses(() => authoriseAdmin(forged, ADMINS), 'forbidden');
  });
});

const FIELDS = {
  name: 'The Loft at 5th & Main',
  displayType: 'Event loft',
  neighborhood: 'Old City',
  purposeSummary: 'A bright loft for launches.',
  description: 'Second floor, step-free.',
  address: '5 Main St, Philadelphia, PA',
  capacity: 'Up to 60',
  phone: '215-555-0199',
  email: 'hello@loft.example',
  website: 'https://loft.example',
  amenities: ['Projector', 'projector', 'Bar'],
  eventUses: ['Book launches'],
};

describe('venue records', () => {
  it('makes readable ids that cannot collide with the bundled catalogue', () => {
    assert.equal(slugify('Time & Peace'), 'time-and-peace');
    assert.equal(slugify('Café Été!'), 'cafe-ete');
    assert.equal(newVenueId('The Loft', 'a1b2c3'), 'the-loft-a1b2c3');
    assert.equal(newVenueId('!!!', 'a1b2c3'), 'venue-a1b2c3');
    assert.match(newVenueId('x'.repeat(200)), /^x{60}-[0-9a-f]{6}$/);
  });

  it('creates a venue with the listing fields, tidied, and nothing about who wrote it', async () => {
    const store = memoryStore();
    const { venueId, created } = await saveVenue(store, { fields: FIELDS, now: T0 });
    assert.ok(created);
    assert.match(venueId, /^the-loft-at-5th-and-main-[0-9a-f]{6}$/);
    const record = store.docs.get(`venues/${venueId}`);
    assert.equal(record.origin, 'admin');
    assert.deepEqual(record.amenities, ['Projector', 'Bar']);
    assert.deepEqual(record.createdAt, T0);
    assert.ok(!('createdBy' in record) && !('updatedBy' in record));
  });

  it('records corrections to a bundled venue without changing its origin later', async () => {
    const store = memoryStore();
    await saveVenue(store, { venueId: 'two-locals', fields: FIELDS, now: T0 });
    const later = new Date(T0.getTime() + DAY);
    await saveVenue(store, {
      venueId: 'two-locals',
      fields: { ...FIELDS, name: 'Two Locals' },
      now: later,
    });
    const record = store.docs.get('venues/two-locals');
    assert.equal(record.origin, 'catalogue');
    assert.equal(record.name, 'Two Locals');
    assert.deepEqual(record.createdAt, T0);
    assert.deepEqual(record.updatedAt, later);
  });

  it('leaves amenities and tags alone when a save leaves them out', async () => {
    const store = memoryStore();
    await saveVenue(store, { venueId: 'two-locals', fields: FIELDS, now: T0 });
    await saveVenue(store, { venueId: 'two-locals', fields: { name: 'Two Locals' }, now: T0 });
    assert.deepEqual(store.docs.get('venues/two-locals').amenities, ['Projector', 'Bar']);
    assert.deepEqual(store.docs.get('venues/two-locals').eventUses, ['Book launches']);
  });

  it('refuses a venue without a name, or with fields that would be refused for an owner', async () => {
    await assert.rejects(saveVenue(memoryStore(), { fields: { ...FIELDS, name: ' ' }, now: T0 }), {
      reason: 'invalid-input',
    });
    await assert.rejects(
      saveVenue(memoryStore(), { fields: { ...FIELDS, website: 'loft.example' }, now: T0 }),
      (error) => error.fieldErrors?.website !== undefined,
    );
    await assert.rejects(
      saveVenue(memoryStore(), { venueId: '../users/x', fields: FIELDS, now: T0 }),
      { reason: 'noListing' },
    );
  });

  it('reads a record back with dates as milliseconds, and only the fields it holds', () => {
    const row = venueRecordRow('the-loft-a1b2c3', { ...FIELDS, origin: 'admin', createdAt: T0 });
    assert.equal(row.createdAt, T0.getTime());
    assert.equal(row.updatedAt, null);
    assert.equal(row.origin, 'admin');
    assert.equal(row.fields.name, FIELDS.name);
    const archivedOnly = venueRecordRow('two-locals', { archived: true, origin: 'catalogue' });
    assert.deepEqual(archivedOnly.fields, {});
    assert.equal(archivedOnly.photos, null);
    assert.equal(archivedOnly.archived, true);
  });

  const PHOTO_OPTS = { bucket: 'b', storageOrigin: 'https://storage.example' };
  const upload = (venueId, name = 'a1.jpg') => {
    const path = `venue-photos/${venueId}/${name}`;
    return { kind: 'upload', path, url: `https://storage.example/v0/b/b/o/${encodeURIComponent(path)}?alt=media` };
  };

  it('keeps photos uploaded for this venue, cover first', async () => {
    const store = memoryStore();
    const photos = [upload('two-locals'), { kind: 'reference' }];
    const { changed } = await saveVenue(store, {
      venueId: 'two-locals', fields: FIELDS, photos, ...PHOTO_OPTS, now: T0,
    });
    assert.ok(changed.includes('photos'));
    assert.deepEqual(store.docs.get('venues/two-locals').photos, photos);
  });

  it('refuses photos uploaded for another venue, or from anywhere else', async () => {
    for (const photo of [
      upload('mural-city'),
      { ...upload('two-locals'), url: 'https://evil.example/x.jpg' },
      upload('two-locals', '../x.jpg'),
    ]) {
      await assert.rejects(
        saveVenue(memoryStore(), {
          venueId: 'two-locals', fields: FIELDS, photos: [photo], ...PHOTO_OPTS, now: T0,
        }),
        { reason: 'invalid-input' },
      );
    }
  });

  it('accepts only reasonably sized JPEGs', () => {
    checkPhotoBytes(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2]));
    assert.throws(() => checkPhotoBytes(Buffer.from('<svg/>')), { reason: 'invalid-input' });
    assert.throws(() => checkPhotoBytes(Buffer.alloc(0)), { reason: 'invalid-input' });
    const huge = Buffer.alloc(5 * 1024 * 1024);
    huge.set([0xff, 0xd8, 0xff]);
    assert.throws(() => checkPhotoBytes(huge), { reason: 'invalid-input' });
  });

  it('archives and restores without losing the team’s edits', async () => {
    const store = memoryStore();
    await saveVenue(store, { venueId: 'two-locals', fields: FIELDS, now: T0 });
    await setVenueArchived(store, { venueId: 'two-locals', archived: true, now: T0 });
    assert.equal(store.docs.get('venues/two-locals').archived, true);
    assert.equal(store.docs.get('venues/two-locals').name, FIELDS.name);
    await saveVenue(store, { venueId: 'two-locals', fields: FIELDS, now: T0 });
    assert.equal(store.docs.get('venues/two-locals').archived, true, 'an edit does not restore');
    await setVenueArchived(store, { venueId: 'two-locals', archived: false, now: T0 });
    assert.equal(store.docs.get('venues/two-locals').archived, false);
  });

  it('archives a bundled venue the team never edited, with nothing else in its record', async () => {
    const store = memoryStore();
    await setVenueArchived(store, { venueId: 'mural-city', archived: true, now: T0 });
    const row = venueRecordRow('mural-city', store.docs.get('venues/mural-city'));
    assert.deepEqual(row.fields, {});
    assert.equal(row.archived, true);
    assert.equal(row.origin, 'catalogue');
  });
});

describe('invitation rows', () => {
  const linkFor = (t) => `https://godibz.com/invite/${t}`;
  const invite = {
    venueId: 'two-locals',
    email: 'owner@twolocals.example',
    token: 'tok',
    status: 'pending',
    seed: { name: 'Two Locals' },
    createdAt: T0,
    expiresAt: new Date(T0.getTime() + 30 * DAY),
  };

  it('gives the link only while the invitation still works', () => {
    assert.equal(invitationRow('i1', invite, T0, linkFor).link, 'https://godibz.com/invite/tok');
    const late = new Date(T0.getTime() + 31 * DAY);
    const expired = invitationRow('i1', invite, late, linkFor);
    assert.equal(expired.status, 'expired');
    assert.equal(expired.link, null);
    assert.equal(invitationRow('i1', { ...invite, status: 'revoked' }, T0, linkFor).link, null);
    assert.equal(invitationRow('i1', { ...invite, status: 'redeemed' }, T0, linkFor).link, null);
  });

  it('shows the dates the portal lists', () => {
    const row = invitationRow('i1', invite, T0, linkFor);
    assert.equal(row.createdAt, T0.getTime());
    assert.equal(row.expiresAt, T0.getTime() + 30 * DAY);
    assert.equal(row.venueName, 'Two Locals');
  });
});

describe('accounts and the dashboard', () => {
  const user = (uid, email, created) => ({
    uid,
    email,
    metadata: { creationTime: new Date(created).toUTCString(), lastSignInTime: null },
  });
  const users = [
    user('a', 'First@dibs.example', T0),
    user('o', 'owner@venue.example', T0.getTime() + DAY),
    user('p', 'planner@example.com', T0.getTime() + 2 * DAY),
    user('q', 'another@example.com', T0.getTime() + 3 * DAY),
  ];
  const listings = [{ id: 'two-locals', data: { ownerId: 'o' } }];

  it('tells admins, owners and organisers apart', () => {
    assert.equal(accountRole({ email: 'FIRST@dibs.example', allowlist: ADMINS }), 'admin');
    assert.equal(accountRole({ email: 'x@y.example', ownsVenues: true, allowlist: ADMINS }), 'owner');
    assert.equal(accountRole({ email: 'x@y.example', allowlist: ADMINS }), 'organiser');
  });

  it('lists accounts newest first, with the venues each owns', () => {
    const rows = accountRows(users, listings, ADMINS);
    assert.deepEqual(
      rows.map((r) => [r.uid, r.role]),
      [
        ['q', 'organiser'],
        ['p', 'organiser'],
        ['o', 'owner'],
        ['a', 'admin'],
      ],
    );
    assert.deepEqual(rows.find((r) => r.uid === 'o').venues, ['two-locals']);
  });

  it('counts live invitations, organisers and enquiries', () => {
    const accounts = accountRows(users, listings, ADMINS);
    const live = { status: 'pending', expiresAt: new Date(T0.getTime() + DAY) };
    const invitations = [
      { id: '1', data: live },
      { id: '2', data: { ...live, expiresAt: new Date(T0.getTime() - 1) } },
      { id: '3', data: { ...live, status: 'revoked' } },
      { id: '4', data: { ...live, status: 'redeemed' } },
    ];
    assert.deepEqual(overviewCounts({ invitations, accounts, events: 3, enquiries: 7, now: T0 }), {
      activeInvitations: 1,
      registeredOrganisers: 2,
      eventsCreated: 3,
      eventEnquiries: 7,
    });
  });
});

describe('events, enquiries, suspension and the audit log', () => {
  it('reads events and both kinds of enquiry defensively', () => {
    const event = eventRow('e1', { title: 'Supper club', organizerId: 'p', venueId: 'two-locals', capacity: 20, createdAt: T0 });
    assert.equal(event.stage, 'posted');
    assert.equal(event.visibility, 'public');
    assert.equal(event.createdAt, T0.getTime());
    const thread = threadEnquiryRow('t1', { spaceId: 'two-locals', organizerId: 'p', status: 'pending', request: { title: 'Launch', date: 'Sat 3 Jan' } });
    assert.deepEqual([thread.kind, thread.venueId, thread.status, thread.title], ['venue', 'two-locals', 'pending', 'Launch']);
    const concierge = conciergeEnquiryRow('c1', { organizerId: 'p', occasion: 'Birthday', headcount: 12, status: 'planning' });
    assert.deepEqual([concierge.kind, concierge.headcount, concierge.venueId], ['concierge', '12', null]);
  });

  it('counts each organiser’s events and enquiries', () => {
    const users = [{ uid: 'p', email: 'p@example.com', metadata: {} }];
    const [row] = accountRows(users, [], ADMINS, {
      profiles: [{ id: 'p', data: { name: 'Pat', bio: 'Runs a book club' } }],
      events: [{ organizerId: 'p' }, { organizerId: 'p' }, { organizerId: 'q' }],
      enquiries: [{ organizerId: 'p' }],
    });
    assert.deepEqual([row.name, row.events, row.enquiries, row.suspended], ['Pat', 2, 1, false]);
  });

  it('never suspends an admin, including yourself', () => {
    const admin = { uid: 'a', email: 'first@dibs.example' };
    assert.throws(() => assertSuspendable({ target: { uid: 'a', email: 'first@dibs.example' }, admin, allowlist: ADMINS }), { reason: 'forbidden' });
    assert.throws(() => assertSuspendable({ target: { uid: 'b', email: 'Second@dibs.example' }, admin, allowlist: ADMINS }), { reason: 'forbidden' });
    assert.throws(() => assertSuspendable({ target: null, admin, allowlist: ADMINS }), { reason: 'invalid' });
    assertSuspendable({ target: { uid: 'p', email: 'p@example.com' }, admin, allowlist: ADMINS });
  });

  it('records who did what, and refuses actions it does not know', () => {
    const admin = { uid: 'a', email: 'first@dibs.example' };
    const entry = auditEntry({ action: 'venue.archive', admin, target: { type: 'venue', id: 'two-locals' }, summary: 'Archived Two Locals', now: T0 });
    assert.deepEqual(entry, {
      action: 'venue.archive', actorUid: 'a', actorEmail: 'first@dibs.example',
      targetType: 'venue', targetId: 'two-locals', summary: 'Archived Two Locals', at: T0,
    });
    assert.throws(() => auditEntry({ action: 'venue.delete', admin, target: { type: 'venue', id: 'x' }, now: T0 }));
  });
});

describe('invitation emails', () => {
  const path = 'mail/invite-key';

  it('accepts only opaque send keys', () => {
    assert.equal(isSendKey('a1B2c3D4e5F6g7H8_-'), true);
    assert.equal(isSendKey('short'), false);
    assert.equal(isSendKey('has spaces in it, sixteen+'), false);
    assert.equal(isSendKey(undefined), false);
  });

  it('lets one attempt send, refuses an overlapping one and repeats a finished one', async () => {
    const store = memoryStore();
    assert.equal(await takeInvitationSend(store, { path, by: 'admin', now: T0 }), null);
    await assert.rejects(
      takeInvitationSend(store, { path, by: 'admin', now: new Date(T0.getTime() + 1000) }),
      (error) => error instanceof OnboardingError && error.reason === 'in-progress',
    );
    const result = { inviteId: 'i1', to: 'owner@venue.example', status: 'sent', sentAt: T0.getTime() };
    await finishInvitationSend(store, { path, status: 'sent', result, now: T0 });
    assert.deepEqual(await takeInvitationSend(store, { path, by: 'admin', now: T0 }), result);
  });

  it('repeats a finished Gmail draft rather than making another invitation', async () => {
    const store = memoryStore();
    await takeInvitationSend(store, { path, by: 'admin', now: T0 });
    const result = { inviteId: 'i1', link: 'l', to: 'owner@venue.example', status: 'drafted', sentAt: T0.getTime() };
    await finishInvitationSend(store, { path, status: 'drafted', result, now: T0 });
    assert.deepEqual(await takeInvitationSend(store, { path, by: 'admin', now: T0 }), result);
  });

  it('lets a failed or abandoned attempt be tried again', async () => {
    const store = memoryStore();
    await takeInvitationSend(store, { path, by: 'admin', now: T0 });
    await finishInvitationSend(store, { path, status: 'failed', now: T0 });
    assert.equal(await takeInvitationSend(store, { path, by: 'admin', now: T0 }), null);
    // Abandoned: the lease runs out.
    assert.equal(
      await takeInvitationSend(store, { path, by: 'admin', now: new Date(T0.getTime() + DAY) }),
      null,
    );
    assert.equal(store.docs.get(path).attempts, 3);
  });

  it('records each send on its invitation and lists the latest', async () => {
    const store = memoryStore();
    store.docs.set('invitations/i1', {
      venueId: 'the-loft',
      email: 'owner@venue.example',
      token: 't',
      status: 'pending',
      seed: { name: 'The Loft' },
      createdAt: T0,
      expiresAt: new Date(T0.getTime() + 30 * DAY),
    });
    for (let i = 0; i < MAX_SEND_RECORDS + 2; i++) {
      await recordInvitationSend(store, {
        inviteId: 'i1',
        send: { to: 'owner@venue.example', name: 'Sam', sender: 'Alex', subject: `s${i}`, status: i % 2 ? 'failed' : 'sent', at: T0 },
      });
    }
    const invite = store.docs.get('invitations/i1');
    assert.equal(invite.sends.length, MAX_SEND_RECORDS);
    assert.equal(invite.sends[0].subject, 's2');
    const row = invitationRow('i1', invite, T0, () => 'link');
    assert.equal(row.sendCount, MAX_SEND_RECORDS);
    assert.deepEqual(row.lastSend, {
      to: 'owner@venue.example',
      name: 'Sam',
      sender: 'Alex',
      subject: `s${MAX_SEND_RECORDS + 1}`,
      status: 'failed',
      at: T0.getTime(),
    });
  });

  it('never records a send on an invitation that is gone', async () => {
    const store = memoryStore();
    await recordInvitationSend(store, { inviteId: 'nope', send: { to: 'x', status: 'sent', at: T0 } });
    assert.equal(store.docs.has('invitations/nope'), false);
  });
});

describe('organiser invitations', () => {
  const message = { senderName: 'Emma', recipientName: 'Sam Lee', subject: 'Hi', body: 'Body' };

  it('require the recipient’s name', () => {
    assert.deepEqual(checkOrganiserMessage(message, {}), {});
    assert.match(checkOrganiserMessage({ ...message, recipientName: '' }, {}).recipientName, /name/);
  });

  it('record the send without the body, and read back safely', () => {
    const record = organiserInvitationRecord({
      email: 'sam@example.com',
      message,
      status: 'sent',
      now: T0,
      by: 'admin@godibz.com',
      existingAccount: true,
      providerId: 'msg_1',
    });
    assert.equal('body' in record, false);
    assert.equal(record.providerId, 'msg_1');
    const row = organiserInvitationRow('abc', { ...record, at: T0 });
    assert.deepEqual(row, {
      id: 'abc',
      to: 'sam@example.com',
      name: 'Sam Lee',
      sender: 'Emma',
      subject: 'Hi',
      status: 'sent',
      existingAccount: true,
      by: 'admin@godibz.com',
      at: T0.getTime(),
    });
    assert.equal(organiserInvitationRow('x', { status: 'weird' }).status, 'failed');
  });

  it('are an audited action', () => {
    const entry = auditEntry({
      action: 'organiser_invitation.email',
      admin: { uid: 'u1', email: 'a@x.com' },
      target: { type: 'organiser_invitation', id: 'abc' },
      now: T0,
    });
    assert.equal(entry.action, 'organiser_invitation.email');
  });
});
