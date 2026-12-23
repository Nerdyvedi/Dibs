import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  isInviteToken,
  invitationLink,
  previewPath,
  completePath,
  toFailure,
  deadInviteCopy,
} from './invite-model.ts';
import {
  applyListing,
  changesFrom,
  coverImage,
  draftErrors,
  draftFromListing,
  makeCover,
  mergeListings,
  movePhoto,
  removePhoto,
  replacePhoto,
  textToList,
  toListing,
  type Listing,
} from './listing-model.ts';
import { searchVenues, type VenueCatalogue } from './venues.ts';

const catalogue = JSON.parse(
  readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'),
) as VenueCatalogue;
const VENUES = catalogue.spaces;
const twoLocals = VENUES.find((venue) => venue.id === 'two-locals')!;

function listing(overrides: Partial<Listing> = {}): Listing {
  return toListing('two-locals', {
    ownerId: 'owner-1',
    name: 'Two Locals Café',
    displayType: 'Café',
    neighborhood: 'Fishtown',
    purposeSummary: 'Bright and friendly.',
    description: 'Owner’s description.',
    address: '1 Main St',
    capacity: '40 standing',
    phone: '215-555-0100',
    email: 'hi@twolocals.example',
    website: 'https://twolocals.example',
    amenities: ['Wi-Fi'],
    eventUses: ['Book launches'],
    photos: [{ kind: 'upload', url: 'https://x/a.jpg', path: 'listings/owner-1/two-locals/a.jpg' }],
    referenceAvailable: true,
    ...overrides,
  });
}

describe('a claimed listing over the bundled venue', () => {
  it('shows the owner’s words and marks the venue claimed', () => {
    const venue = applyListing(twoLocals, listing());
    assert.equal(venue.name, 'Two Locals Café');
    assert.equal(venue.claim_status, 'claimed');
    assert.equal(venue.detail, 'Owner’s description.');
    assert.equal(venue.capacity_on_card, '40 standing');
    assert.deepEqual(venue.advertised_event_uses, ['Book launches']);
    assert.deepEqual(venue.amenities, ['Wi-Fi']);
    assert.equal(venue.owner_id, 'owner-1');
    assert.equal(coverImage(venue)?.kind, 'upload');
  });

  it('is found by search under its new words, and claimed venues sort first', () => {
    const merged = mergeListings(VENUES, [listing()]);
    assert.equal(merged.length, VENUES.length);
    assert.equal(merged[0].id, 'two-locals');
    assert.deepEqual(
      searchVenues(merged, 'book launch').map((v) => v.id),
      ['two-locals'],
    );
  });

  it('ignores a listing document with no owner', () => {
    const merged = mergeListings(VENUES, [listing({ ownerId: '' })]);
    assert.equal(merged.find((v) => v.id === 'two-locals')!.claim_status, 'unclaimed');
  });

  it('cover: the reference photo until the owner has a gallery; none if they removed all', () => {
    assert.deepEqual(coverImage(twoLocals), { kind: 'reference' });
    assert.equal(coverImage(applyListing(twoLocals, listing({ photos: [] }))), null);
  });

  it('reads untrusted documents defensively', () => {
    const read = toListing('x', {
      name: 5,
      photos: [{ kind: 'upload' }, { kind: 'reference' }, 'junk'],
      amenities: ['a', 3],
    });
    assert.equal(read.name, '');
    assert.deepEqual(read.photos, [{ kind: 'reference' }]);
    assert.deepEqual(read.amenities, ['a']);
  });
});

describe('editing', () => {
  it('a draft round-trips with no changes, and reports only what changed', () => {
    const saved = listing();
    const draft = draftFromListing(saved);
    assert.deepEqual(changesFrom(saved, draft), {});
    assert.deepEqual(
      changesFrom(saved, {
        ...draft,
        capacity: ' 60 seated ',
        amenities: 'Wi-Fi\nProjector, wi-fi',
      }),
      { capacity: '60 seated', amenities: ['Wi-Fi', 'Projector'] },
    );
  });

  it('finds problems before the server does', () => {
    const errors = draftErrors({
      ...draftFromListing(listing()),
      name: ' ',
      website: 'twolocals.example',
      email: 'nope',
      amenities: 'x'.repeat(61),
    });
    assert.deepEqual(Object.keys(errors).sort(), ['amenities', 'email', 'name', 'website']);
  });

  it('lists: one per line or comma, tidied and deduplicated', () => {
    assert.deepEqual(textToList(' Wi-Fi \n\nProjector,  wi-fi , Step-free   access'), [
      'Wi-Fi',
      'Projector',
      'Step-free access',
    ]);
  });

  it('photos: cover, reorder, remove, replace', () => {
    const photos = ['a', 'b', 'c', 'd'];
    assert.deepEqual(makeCover(photos, 2), ['c', 'a', 'b', 'd']);
    assert.deepEqual(makeCover(photos, 0), photos);
    assert.deepEqual(movePhoto(photos, 1, 1), ['a', 'c', 'b', 'd']);
    assert.deepEqual(movePhoto(photos, 0, -1), photos);
    assert.deepEqual(removePhoto(photos, 1), ['a', 'c', 'd']);
    assert.deepEqual(replacePhoto(photos, 3, 'e'), ['a', 'b', 'c', 'e']);
  });
});

describe('invitation links', () => {
  const token = 'A'.repeat(43);

  it('recognises tokens and builds the paths the flow uses', () => {
    assert.ok(isInviteToken(token));
    assert.ok(!isInviteToken('short'));
    assert.ok(!isInviteToken('../../etc/passwd-and-some-more-characters-here'));
    assert.equal(
      invitationLink('https://godibz.com/', token),
      `https://godibz.com/invite/${token}`,
    );
    assert.equal(previewPath('two-locals', token), `/spaces/two-locals?invite=${token}`);
    assert.equal(completePath(token), `/invite/${token}?step=complete`);
  });

  it('turns function refusals into reasons and the server’s own words', () => {
    assert.deepEqual(
      toFailure({
        code: 'functions/permission-denied',
        message: 'This invitation was sent to a different email address (ow•••@x.example).',
        details: { reason: 'wrong-email' },
      }),
      {
        reason: 'wrong-email',
        message: 'This invitation was sent to a different email address (ow•••@x.example).',
      },
    );
    assert.equal(
      toFailure({
        code: 'functions/invalid-argument',
        message: 'x',
        details: { reason: 'invalid-input', fieldErrors: { name: 'Required.' } },
      }).fieldErrors?.name,
      'Required.',
    );
    assert.equal(
      toFailure({ code: 'functions/resource-exhausted', message: 'Wait.' }).reason,
      'rate-limited',
    );
    assert.equal(toFailure({ code: 'functions/internal', message: 'internal' }).reason, 'unavailable');
    assert.equal(toFailure({ code: 'functions/internal', message: 'internal [0]' }).reason, 'unavailable');
    assert.equal(
      toFailure({ code: 'functions/permission-denied', message: 'Use that address. [403]', details: { reason: 'wrong-email' } }).message,
      'Use that address.',
    );
    assert.ok(!toFailure({ code: 'functions/not-found', message: 'not-found' }).message.includes('not-found'));
    assert.equal(toFailure(new Error('boom')).message, 'boom');
    assert.equal(toFailure(null).reason, 'unknown');
  });

  it('has something to say for every dead link, and nothing for a live one', () => {
    for (const state of ['invalid', 'revoked', 'expired', 'redeemed'] as const) {
      assert.ok(deadInviteCopy(state)?.title);
    }
    assert.equal(deadInviteCopy('pending'), null);
  });
});
