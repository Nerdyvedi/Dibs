/**
 * The onboarding rules end to end, against an in-memory store that behaves
 * like Firestore where it matters here: transactions run one at a time,
 * commit all-or-nothing, and must do every read before any write.
 */
import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import {
  analyticsEvent,
  checkClaimEmail,
  claimSpace,
  createInvitation,
  describeInvitation,
  finishWelcomeEmail,
  inviteIdFor,
  inviteState,
  maskEmail,
  newToken,
  listingFromDraft,
  OnboardingError,
  publishHostListing,
  regenerateInvitation,
  removedUploads,
  revokeInvitation,
  sanitiseListingFields,
  sanitisePhotos,
  takeWelcomeEmail,
  updateListing,
} from './onboarding.js';
import { renderClaimVerificationEmail, renderWelcomeEmail, WELCOME } from './onboarding-email.js';

const BUCKET = 'test-bucket';
const DAY = 86_400_000;
const T0 = new Date('2026-12-19T12:00:00Z');
const at = (ms) => new Date(T0.getTime() + ms);

function memoryStore() {
  const docs = new Map();
  const clone = (value) => (value === undefined ? undefined : structuredClone(value));
  let queue = Promise.resolve();

  const parentOf = (path) => path.split('/').slice(0, -1).join('/');

  return {
    docs,
    async get(path) {
      return clone(docs.get(path)) ?? null;
    },
    async set(path, data) {
      docs.set(path, clone(data));
    },
    async update(path, data) {
      if (!docs.has(path)) throw new Error(`no document ${path}`);
      docs.set(path, { ...docs.get(path), ...clone(data) });
    },
    runTransaction(fn) {
      const run = queue.then(async () => {
        const writes = [];
        const write = (apply) => writes.push(apply);
        const read = (value) => {
          if (writes.length > 0) throw new Error('Firestore transactions read before they write');
          return value;
        };
        const tx = {
          get: async (path) => read(clone(docs.get(path)) ?? null),
          query: async (collection, filters) =>
            read(
              [...docs.entries()]
                .filter(([path]) => parentOf(path) === collection)
                .filter(([, data]) => filters.every(([field, , value]) => data[field] === value))
                .map(([path, data]) => ({ id: path.split('/').pop(), data: clone(data) })),
            ),
          set: (path, data) => write(() => docs.set(path, clone(data))),
          update: (path, data) =>
            write(() => {
              if (!docs.has(path)) throw new Error(`no document ${path}`);
              docs.set(path, { ...docs.get(path), ...clone(data) });
            }),
        };
        const result = await fn(tx);
        for (const apply of writes) apply();
        return result;
      });
      queue = run.catch(() => undefined);
      return run;
    },
  };
}

const SEED = {
  name: 'Two Locals',
  neighborhood: 'Fishtown',
  displayType: 'Café',
  purposeSummary: 'A bright café for small gatherings.',
  description: 'A neighbourhood café.',
  address: '1 Frankford Ave, Philadelphia, PA',
  capacity: 'Up to 30',
  phone: '215-555-0100',
  email: 'hello@twolocals.example',
  website: 'https://twolocals.example',
  eventUses: ['Birthday parties'],
  hasReferencePhoto: true,
};

const OWNER_EMAIL = 'owner@twolocals.example';

async function invited(store = memoryStore(), overrides = {}) {
  const { token, inviteId } = await createInvitation(store, {
    adminUid: 'team-1',
    venueId: 'two-locals',
    email: ' Owner@TwoLocals.example ',
    seed: SEED,
    now: T0,
    ...overrides,
  });
  return { store, token, inviteId };
}

const asOwner = (uid = 'owner-1', email = OWNER_EMAIL) => ({ uid, email, emailVerified: true });

async function rejects(promise, reason) {
  await assert.rejects(promise, (error) => {
    assert.ok(error instanceof OnboardingError, `expected OnboardingError, got ${error}`);
    assert.equal(error.reason, reason);
    return true;
  });
}

function analytics(store) {
  return [...store.docs.entries()].filter(([path]) => path.startsWith('analytics_events/'));
}

function uploadPhoto(uid, venueId, name) {
  const path = `listings/${uid}/${venueId}/${name}.jpg`;
  return {
    kind: 'upload',
    path,
    url: `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=x`,
  };
}

describe('invitations', () => {
  it('stores the address normalised and the id as a hash, never the id as the token', async () => {
    const { store, token, inviteId } = await invited();
    assert.equal(inviteId, inviteIdFor(token));
    assert.notEqual(inviteId, token);
    const invite = store.docs.get(`invitations/${inviteId}`);
    assert.equal(invite.email, OWNER_EMAIL);
    assert.equal(invite.status, 'pending');
    assert.equal(invite.expiresAt.getTime(), T0.getTime() + 30 * DAY);
  });

  it('refuses a second live invitation for the same space', async () => {
    const { store } = await invited();
    await rejects(invited(store), 'already-invited');
  });

  it('refuses to invite an owner to a space that is already claimed', async () => {
    const { store, token } = await invited();
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    await rejects(invited(store), 'claimed');
  });

  it('describes a link without revealing the address', async () => {
    const { store, token, inviteId } = await invited();
    const described = await describeInvitation(store, { token, now: at(1000) });
    assert.deepEqual(described, {
      state: 'pending',
      inviteId,
      venueId: 'two-locals',
      venueName: 'Two Locals',
      emailHint: 'ow•••@twolocals.example',
      redeemedByYou: false,
    });
    assert.deepEqual(await describeInvitation(store, { token: newToken(), now: T0 }), {
      state: 'invalid',
    });
    assert.deepEqual(await describeInvitation(store, { token: '../etc', now: T0 }), {
      state: 'invalid',
    });
  });

  it('expires on the clock and can be revoked', async () => {
    const { store, token, inviteId } = await invited();
    assert.equal(inviteState(store.docs.get(`invitations/${inviteId}`), at(30 * DAY)), 'expired');
    await rejects(claimSpace(store, { token, ...asOwner(), now: at(31 * DAY) }), 'expired');

    await revokeInvitation(store, { adminUid: 'team-1', inviteId, now: at(1000) });
    await rejects(claimSpace(store, { token, ...asOwner(), now: at(2000) }), 'revoked');
    await rejects(checkClaimEmail(store, { token, email: OWNER_EMAIL, now: at(2000) }), 'revoked');
  });

  it('regenerating kills the old link and the new one claims', async () => {
    const { store, token, inviteId } = await invited();
    const fresh = await regenerateInvitation(store, {
      adminUid: 'team-1',
      inviteId,
      now: at(1000),
    });
    assert.notEqual(fresh.token, token);
    assert.equal(store.docs.get(`invitations/${inviteId}`).supersededBy, fresh.inviteId);

    await rejects(claimSpace(store, { token, ...asOwner(), now: at(2000) }), 'revoked');
    const claimed = await claimSpace(store, { token: fresh.token, ...asOwner(), now: at(2000) });
    assert.equal(claimed.venueId, 'two-locals');
  });

  it('cannot revoke or regenerate an invitation that has been used', async () => {
    const { store, token, inviteId } = await invited();
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    await rejects(
      revokeInvitation(store, { adminUid: 'team-1', inviteId, now: at(2000) }),
      'claimed',
    );
    await rejects(
      regenerateInvitation(store, { adminUid: 'team-1', inviteId, now: at(2000) }),
      'claimed',
    );
  });
});

describe('claiming a space', () => {
  it('runs the whole flow: check the address, claim, welcome once', async () => {
    const { store, token, inviteId } = await invited();

    // Before the link is sent: only the invited address passes.
    await rejects(
      checkClaimEmail(store, { token, email: 'someone@else.example', now: at(1000) }),
      'wrong-email',
    );
    const checked = await checkClaimEmail(store, {
      token,
      email: 'OWNER@twolocals.example',
      now: at(1000),
    });
    assert.equal(checked.venueId, 'two-locals');

    // After the link is opened: the claim.
    const result = await claimSpace(store, { token, ...asOwner(), now: at(2000) });
    assert.deepEqual(result, { venueId: 'two-locals', inviteId, alreadyClaimed: false });

    const listing = store.docs.get('listings/two-locals');
    assert.equal(listing.ownerId, 'owner-1');
    assert.equal(listing.name, 'Two Locals');
    assert.deepEqual(listing.photos, [{ kind: 'reference' }]);
    assert.equal(listing.referenceAvailable, true);
    assert.equal(listing.hasReferencePhoto, undefined);

    const invite = store.docs.get(`invitations/${inviteId}`);
    assert.equal(invite.status, 'redeemed');
    assert.equal(invite.redeemedBy, 'owner-1');

    assert.equal(store.docs.get('users/owner-1/notifications/welcome').kind, 'welcome');
    assert.equal(store.docs.get('mail/welcome-owner-1').status, 'pending');

    const names = analytics(store)
      .map(([, event]) => event.name)
      .sort();
    assert.deepEqual(names, ['email_verified', 'invitation_created', 'space_claimed']);

    // The welcome email: taken once, then never again.
    const mail = await takeWelcomeEmail(store, { uid: 'owner-1', now: at(3000) });
    assert.deepEqual(mail, { to: OWNER_EMAIL, venueId: 'two-locals' });
    assert.equal(await takeWelcomeEmail(store, { uid: 'owner-1', now: at(3001) }), null, 'leased');
    await finishWelcomeEmail(store, { uid: 'owner-1', sent: true, now: at(4000) });
    assert.equal(await takeWelcomeEmail(store, { uid: 'owner-1', now: at(10 * 60_000) }), null);
  });

  it('a retry by the same owner succeeds and writes nothing new', async () => {
    const { store, token } = await invited();
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    store.docs.set('users/owner-1/notifications/welcome', {
      ...store.docs.get('users/owner-1/notifications/welcome'),
      dismissedAt: at(1500),
    });
    const before = new Map([...store.docs].map(([k, v]) => [k, JSON.stringify(v)]));

    const again = await claimSpace(store, { token, ...asOwner(), now: at(2000) });
    assert.equal(again.alreadyClaimed, true);
    assert.equal(again.venueId, 'two-locals');

    const after = new Map([...store.docs].map(([k, v]) => [k, JSON.stringify(v)]));
    assert.deepEqual(after, before, 'no duplicate notification, email or analytics');
  });

  it('two simultaneous claims of one space: exactly one wins', async () => {
    const store = memoryStore();
    const first = await invited(store);
    // A second, regenerated link for the same space, to a second account
    // that has somehow proved the same address.
    const second = await regenerateInvitation(store, {
      adminUid: 'team-1',
      inviteId: first.inviteId,
      now: at(10),
    });
    // Put the first link back in play to race both.
    store.docs.set(`invitations/${first.inviteId}`, {
      ...store.docs.get(`invitations/${first.inviteId}`),
      status: 'pending',
    });

    const outcomes = await Promise.allSettled([
      claimSpace(store, { token: first.token, ...asOwner('owner-a'), now: at(1000) }),
      claimSpace(store, { token: second.token, ...asOwner('owner-b'), now: at(1000) }),
    ]);
    const won = outcomes.filter((o) => o.status === 'fulfilled');
    const lost = outcomes.filter((o) => o.status === 'rejected');
    assert.equal(won.length, 1);
    assert.equal(lost.length, 1);
    assert.equal(lost[0].reason.reason, 'claimed');
    assert.equal(store.docs.get('listings/two-locals').ownerId, 'owner-a');
  });

  it('another account cannot take a claimed space with the used link', async () => {
    const { store, token } = await invited();
    await claimSpace(store, { token, ...asOwner('owner-1'), now: at(1000) });
    await rejects(claimSpace(store, { token, ...asOwner('intruder'), now: at(2000) }), 'claimed');
    assert.equal(store.docs.get('listings/two-locals').ownerId, 'owner-1');
  });

  it('needs the invited address, verified, on the signed-in account', async () => {
    const { store, token } = await invited();
    await rejects(
      claimSpace(store, { token, ...asOwner('owner-1', 'other@example.com'), now: at(1000) }),
      'wrong-email',
    );
    await rejects(
      claimSpace(store, {
        token,
        uid: 'owner-1',
        email: OWNER_EMAIL,
        emailVerified: false,
        now: at(1000),
      }),
      'unverified',
    );
    await rejects(
      claimSpace(store, {
        token,
        uid: null,
        email: OWNER_EMAIL,
        emailVerified: true,
        now: at(1000),
      }),
      'unauthenticated',
    );
    await rejects(claimSpace(store, { token: newToken(), ...asOwner(), now: at(1000) }), 'invalid');
    assert.equal(
      store.docs.has('listings/two-locals'),
      false,
      'nothing written by a refused claim',
    );
  });

  it('a second space claimed by the same owner does not welcome them twice', async () => {
    const store = memoryStore();
    const a = await invited(store);
    const b = await invited(store, {
      venueId: 'mural-city',
      seed: { ...SEED, name: 'Mural City' },
    });
    await claimSpace(store, { token: a.token, ...asOwner(), now: at(1000) });
    await claimSpace(store, { token: b.token, ...asOwner(), now: at(2000) });
    assert.equal(store.docs.get('listings/mural-city').ownerId, 'owner-1');
    assert.equal(store.docs.get('users/owner-1/notifications/welcome').venueId, 'two-locals');
    assert.equal(store.docs.get('mail/welcome-owner-1').venueId, 'two-locals');
  });

  it('a failed welcome email can be retried, a bounded number of times', async () => {
    const { store, token } = await invited();
    await claimSpace(store, { token, ...asOwner(), now: at(0) });
    for (let i = 0; i < 5; i += 1) {
      assert.ok(await takeWelcomeEmail(store, { uid: 'owner-1', now: at(i * 60 * 60_000) }));
      await finishWelcomeEmail(store, { uid: 'owner-1', sent: false, now: at(i * 60 * 60_000) });
    }
    assert.equal(await takeWelcomeEmail(store, { uid: 'owner-1', now: at(6 * 60 * 60_000) }), null);
  });
});

describe('editing a listing', () => {
  async function claimed() {
    const { store, token } = await invited();
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    return store;
  }

  it('the owner can change details; ownership fields are not theirs to change', async () => {
    const store = await claimed();
    const result = await updateListing(store, {
      uid: 'owner-1',
      venueId: 'two-locals',
      changes: {
        name: '  Two Locals   Café ',
        capacity: '40 standing',
        amenities: ['Wi-Fi', 'wi-fi', ' Projector '],
        ownerId: 'someone-else',
        claimedAt: 'never',
      },
      bucket: BUCKET,
      now: at(2000),
    });
    assert.deepEqual(result.changed.sort(), ['amenities', 'capacity', 'name']);
    const listing = store.docs.get('listings/two-locals');
    assert.equal(listing.name, 'Two Locals Café');
    assert.deepEqual(listing.amenities, ['Wi-Fi', 'Projector']);
    assert.equal(listing.ownerId, 'owner-1');
    assert.equal(listing.claimedAt.getTime(), at(1000).getTime());

    const updated = analytics(store).find(([, e]) => e.name === 'listing_updated')[1];
    assert.deepEqual(updated.props.fields.sort(), ['amenities', 'capacity', 'name']);
    assert.equal(JSON.stringify(updated).includes('Two Locals Café'), false, 'no field values');
  });

  it('nobody else can, including other owners', async () => {
    const store = await claimed();
    await rejects(
      updateListing(store, {
        uid: 'intruder',
        venueId: 'two-locals',
        changes: { name: 'Mine' },
        bucket: BUCKET,
        now: at(2000),
      }),
      'notOwner',
    );
    await rejects(
      updateListing(store, {
        uid: null,
        venueId: 'two-locals',
        changes: { name: 'Mine' },
        bucket: BUCKET,
        now: at(2000),
      }),
      'unauthenticated',
    );
    await rejects(
      updateListing(store, {
        uid: 'owner-1',
        venueId: 'mural-city',
        changes: { name: 'Mine' },
        bucket: BUCKET,
        now: at(2000),
      }),
      'noListing',
    );
    assert.equal(store.docs.get('listings/two-locals').name, 'Two Locals');
  });

  it('reports every field problem at once', async () => {
    const store = await claimed();
    await assert.rejects(
      updateListing(store, {
        uid: 'owner-1',
        venueId: 'two-locals',
        changes: { name: '   ', website: 'twolocals', email: 'nope', phone: 'call us' },
        bucket: BUCKET,
        now: at(2000),
      }),
      (error) => {
        assert.deepEqual(Object.keys(error.fieldErrors).sort(), [
          'email',
          'name',
          'phone',
          'website',
        ]);
        return true;
      },
    );
  });

  it('photos: add, reorder for a new cover, remove — and report files to delete', async () => {
    const store = await claimed();
    const a = uploadPhoto('owner-1', 'two-locals', 'a');
    const b = uploadPhoto('owner-1', 'two-locals', 'b');

    await updateListing(store, {
      uid: 'owner-1',
      venueId: 'two-locals',
      changes: { photos: [{ kind: 'reference' }, a, b] },
      bucket: BUCKET,
      now: at(2000),
    });
    const reordered = await updateListing(store, {
      uid: 'owner-1',
      venueId: 'two-locals',
      changes: { photos: [b, { kind: 'reference' }] },
      bucket: BUCKET,
      now: at(3000),
    });
    assert.deepEqual(reordered.removed, [a.path]);
    assert.equal(store.docs.get('listings/two-locals').photos[0].path, b.path, 'b is the cover');
  });

  it('photos must be the owner’s own uploads for this listing', async () => {
    const store = await claimed();
    const attempt = (photos) =>
      updateListing(store, {
        uid: 'owner-1',
        venueId: 'two-locals',
        changes: { photos },
        bucket: BUCKET,
        now: at(2000),
      });

    await rejects(attempt([uploadPhoto('someone-else', 'two-locals', 'a')]), 'invalid-input');
    await rejects(attempt([uploadPhoto('owner-1', 'mural-city', 'a')]), 'invalid-input');
    await rejects(
      attempt([
        { ...uploadPhoto('owner-1', 'two-locals', 'a'), url: 'https://evil.example/a.jpg' },
      ]),
      'invalid-input',
    );
    await rejects(
      attempt([
        uploadPhoto('owner-1', 'two-locals', 'a'),
        uploadPhoto('owner-1', 'two-locals', 'a'),
      ]),
      'invalid-input',
    );
    await rejects(
      attempt(Array.from({ length: 21 }, (_, i) => uploadPhoto('owner-1', 'two-locals', `p${i}`))),
      'invalid-input',
    );
  });
});

describe('the team’s photos of a venue', () => {
  function teamPhoto(venueId, name) {
    const path = `venue-photos/${venueId}/${name}.jpg`;
    return {
      kind: 'upload',
      path,
      url: `https://firebasestorage.googleapis.com/v0/b/${BUCKET}/o/${encodeURIComponent(path)}?alt=media&token=t`,
    };
  }

  /** A venue the team made in the admin portal, with photos, then invited. */
  async function claimedWithTeamPhotos() {
    const store = memoryStore();
    const front = teamPhoto('two-locals', 'front');
    const room = teamPhoto('two-locals', 'room');
    await store.set('venues/two-locals', {
      name: 'Two Locals',
      origin: 'admin',
      photos: [front, room, teamPhoto('mural-city', 'stray'), { kind: 'nonsense' }],
    });
    const { token } = await invited(store, { seed: { ...SEED, hasReferencePhoto: false } });
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    return { store, front, room };
  }

  const save = (store, photos, now = at(2000)) =>
    updateListing(store, {
      uid: 'owner-1',
      venueId: 'two-locals',
      changes: { photos },
      bucket: BUCKET,
      now,
    });

  it('carries over to the claimed listing, so claiming never loses them', async () => {
    const { store, front, room } = await claimedWithTeamPhotos();
    const listing = store.docs.get('listings/two-locals');
    assert.deepEqual(listing.photos, [front, room], 'only this venue’s own team photos');
    assert.equal(listing.referenceAvailable, false);
  });

  it('falls back to the bundled reference photo when the team keeps no gallery', async () => {
    const { store, token } = await invited();
    await store.set('venues/two-locals', { origin: 'catalogue', archived: false });
    await claimSpace(store, { token, ...asOwner(), now: at(1000) });
    assert.deepEqual(store.docs.get('listings/two-locals').photos, [{ kind: 'reference' }]);
  });

  it('the owner can reorder and drop them; dropping one never deletes the team’s file', async () => {
    const { store, front, room } = await claimedWithTeamPhotos();
    const mine = uploadPhoto('owner-1', 'two-locals', 'mine');
    await save(store, [mine, room, front]);
    assert.equal(store.docs.get('listings/two-locals').photos[0].path, mine.path);

    const dropped = await save(store, [mine], at(3000));
    assert.deepEqual(dropped.removed, [], 'team photos stay in Storage');
    const gone = await save(store, [], at(4000));
    assert.deepEqual(gone.removed, [mine.path], 'the owner’s own uploads are deleted');
  });

  it('the owner cannot add a team photo the listing did not start with', async () => {
    const { store, front } = await claimedWithTeamPhotos();
    await rejects(save(store, [front, teamPhoto('two-locals', 'other')]), 'invalid-input');
    await rejects(save(store, [front, teamPhoto('mural-city', 'stray')]), 'invalid-input');
    await rejects(
      save(store, [{ ...front, url: 'https://evil.example/front.jpg' }]),
      'invalid-input',
    );
    // Dropped once, a team photo cannot be brought back from the client.
    await save(store, []);
    await rejects(save(store, [front], at(3000)), 'invalid-input');
  });
});

describe('pieces', () => {
  it('masks addresses', () => {
    assert.equal(maskEmail('vedanta@upenn.edu'), 've•••@upenn.edu');
    assert.equal(maskEmail('a@b.co'), 'a•••@b.co');
    assert.equal(maskEmail('nope'), '');
  });

  it('analytics records carry ids, never tokens or addresses', () => {
    const event = analyticsEvent('space_claimed', T0, { inviteId: 'abc', venueId: 'v', uid: 'u' });
    assert.deepEqual(Object.keys(event).sort(), ['at', 'inviteId', 'name', 'uid', 'venueId']);
    assert.throws(() => analyticsEvent('made_up', T0));
  });

  it('listing fields: tidy text, required name, lists deduplicated', () => {
    assert.deepEqual(
      sanitiseListingFields(
        { name: ' A ', description: 'One\n\n\n\nTwo', amenities: ['x', 'X', ''] },
        { partial: true },
      ),
      {
        name: 'A',
        description: 'One\n\nTwo',
        amenities: ['x'],
      },
    );
    assert.throws(() => sanitiseListingFields({}, { partial: false }), /another look/);
  });

  it('photos: the reference photo only when the venue had one', () => {
    assert.throws(
      () =>
        sanitisePhotos([{ kind: 'reference' }], {
          uid: 'u',
          venueId: 'v',
          bucket: BUCKET,
          referenceAvailable: false,
        }),
      OnboardingError,
    );
    assert.deepEqual(
      removedUploads(
        [
          { kind: 'reference' },
          { kind: 'upload', path: 'listings/u/v/p.jpg' },
          { kind: 'upload', path: 'venue-photos/v/team.jpg' },
        ],
        [{ kind: 'reference' }],
      ),
      ['listings/u/v/p.jpg'],
    );
  });

  it('emails escape what they are given and carry the welcome word for word', () => {
    const verify = renderClaimVerificationEmail({
      link: 'https://godibz.com/auth/finish?a=1&b=<x>',
      email: 'o@x.example',
      venueName: 'Bar <b>',
    });
    assert.ok(verify.html.includes('a=1&amp;b=&lt;x&gt;'));
    assert.ok(!verify.html.includes('<b>'));
    assert.equal(verify.subject, 'Confirm your email to claim Bar <b>');

    const welcome = renderWelcomeEmail({ origin: 'https://godibz.com' });
    assert.equal(welcome.subject, 'Welcome to Dibs!');
    for (const line of [
      WELCOME.thanks,
      WELCOME.body,
      WELCOME.control,
      'https://godibz.com/hosting/listings',
    ]) {
      assert.ok(welcome.text.includes(line), line);
    }
  });
});

describe('a host adding a space of their own', () => {
  const HOST = 'host-1';
  const VENUE = 'host-abc123def456';

  function draft(overrides = {}) {
    return {
      ownerId: HOST,
      status: 'draft',
      name: '  The Back Room ',
      venueType: 'bar',
      street: '1520 Sansom St',
      line2: '',
      city: 'Philadelphia',
      state: 'Pennsylvania',
      zip: '19102',
      description: 'A cosy back room with a long bar. Good for thirty people standing.',
      maxCapacity: '60',
      seatedCapacity: '30',
      eventTypes: ['Workshops', 'Not an option', 'Birthday parties'],
      amenities: ['Wi-Fi', 'Restrooms'],
      photos: [uploadPhoto(HOST, VENUE, 'a'), uploadPhoto(HOST, VENUE, 'b')],
      food: ['in-house'],
      drinks: ['outside', 'bogus'],
      arrangement: 'private',
      pricing: ['discuss'],
      notes: 'No confetti.',
      contactEmail: '',
      ...overrides,
    };
  }

  async function withDraft(overrides) {
    const store = memoryStore();
    await store.set(`listing_drafts/${VENUE}`, draft(overrides));
    return store;
  }

  const publish = (store, overrides = {}) =>
    publishHostListing(store, {
      uid: HOST,
      venueId: VENUE,
      accountEmail: 'Host@Example.com',
      bucket: BUCKET,
      now: T0,
      ...overrides,
    });

  it('publishes a draft as a listing its author owns, and closes the draft', async () => {
    const store = await withDraft();
    assert.deepEqual(await publish(store), { venueId: VENUE, alreadyPublished: false });
    const listing = store.docs.get(`listings/${VENUE}`);
    assert.equal(listing.ownerId, HOST);
    assert.equal(listing.origin, 'host');
    assert.equal(listing.name, 'The Back Room');
    assert.equal(listing.displayType, 'Bar or pub');
    assert.equal(listing.neighborhood, 'Center City');
    assert.equal(listing.address, '1520 Sansom St, Philadelphia, PA 19102');
    assert.equal(listing.capacity, 'Up to 60 guests · 30 seated');
    assert.equal(listing.purposeSummary, 'A cosy back room with a long bar.');
    assert.deepEqual(listing.eventUses, ['Birthday parties', 'Workshops']);
    assert.deepEqual(listing.hosting, {
      food: ['in-house'],
      drinks: ['outside'],
      arrangement: 'private',
      pricing: ['discuss'],
      notes: 'No confetti.',
    });
    assert.equal(listing.email, 'host@example.com');
    assert.equal(listing.photos.length, 2);
    assert.equal(store.docs.get(`listing_drafts/${VENUE}`).status, 'published');
    assert.equal(analytics(store).length, 1);
  });

  it('repeated clicks publish once', async () => {
    const store = await withDraft();
    const results = await Promise.all([publish(store), publish(store), publish(store)]);
    assert.deepEqual(
      results.map((r) => r.alreadyPublished),
      [false, true, true],
    );
    assert.equal(analytics(store).length, 1);
  });

  it('only the draft’s author can publish it', async () => {
    const store = await withDraft();
    await rejects(publish(store, { uid: 'someone-else' }), 'notOwner');
    await rejects(publish(store, { uid: undefined }), 'unauthenticated');
    assert.equal(store.docs.has(`listings/${VENUE}`), false);
  });

  it('never takes over an existing listing or a team venue, or a bundled id', async () => {
    const store = await withDraft();
    await store.set(`listings/${VENUE}`, { ownerId: 'owner-2' });
    await rejects(publish(store), 'claimed');

    const other = await withDraft();
    await other.set(`venues/${VENUE}`, { origin: 'admin' });
    await rejects(publish(other), 'claimed');

    await rejects(publish(await withDraft(), { venueId: 'two-locals' }), 'noDraft');
  });

  it('requires every mandatory detail, reported together', async () => {
    const store = await withDraft({
      name: ' ',
      venueType: 'castle',
      street: 'Sansom St',
      zip: '1910',
      description: '',
      maxCapacity: 'lots',
    });
    await assert.rejects(publish(store), (error) => {
      assert.equal(error.reason, 'invalid-input');
      assert.deepEqual(Object.keys(error.fieldErrors).sort(), [
        'description',
        'maxCapacity',
        'name',
        'street',
        'venueType',
        'zip',
      ]);
      return true;
    });
  });

  it('requires a photo, and only the host’s own uploads for this venue', async () => {
    await rejects(publish(await withDraft({ photos: [] })), 'invalid-input');
    await rejects(
      publish(await withDraft({ photos: [uploadPhoto('someone-else', VENUE, 'a')] })),
      'invalid-input',
    );
    await rejects(publish(await withDraft({ photos: [{ kind: 'reference' }] })), 'invalid-input');
  });

  it('seated capacity cannot exceed the maximum; optional fields may be empty', () => {
    assert.ok(listingFromDraft(draft({ seatedCapacity: '90' })).errors.seatedCapacity);
    const { fields } = listingFromDraft(
      draft({ seatedCapacity: '', line2: '', eventTypes: undefined, food: undefined }),
    );
    assert.equal(fields.capacity, 'Up to 60 guests');
    assert.deepEqual(fields.eventUses, []);
    assert.deepEqual(fields.hosting.food, []);
  });

  it('outside Philadelphia, the city stands in for the neighbourhood', () => {
    const { fields } = listingFromDraft(draft({ city: 'Camden', state: 'NJ', zip: '08102' }));
    assert.equal(fields.neighborhood, 'Camden');
    assert.equal(fields.address, '1520 Sansom St, Camden, NJ 08102');
  });
});
