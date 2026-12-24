import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { mergeListings, toListing } from './listing-model.ts';
import {
  draftErrors,
  emptyDraft,
  hostingLines,
  isHostVenueId,
  isStepComplete,
  newHostVenueId,
  previewVenue,
  stepErrors,
  stepOf,
  summarise,
  toVenueDraft,
  type VenueDraft,
} from './new-venue-model.ts';
import { blankVenue } from './venue-records.ts';

const ID = 'host-abc123def456';
const PHOTO = {
  kind: 'upload' as const,
  url: 'https://x/a.jpg',
  path: `listings/host-1/${ID}/a.jpg`,
};

function complete(overrides: Partial<VenueDraft> = {}): VenueDraft {
  return {
    ...emptyDraft(),
    name: 'The Back Room',
    venueType: 'bar',
    street: '1520 Sansom St',
    zip: '19102',
    description: 'A cosy back room with a long bar. Good for thirty people standing.',
    maxCapacity: '60',
    seatedCapacity: '30',
    photos: [PHOTO],
    ...overrides,
  };
}

describe('a host’s venue draft', () => {
  it('starts in Philadelphia and is not yet publishable', () => {
    const draft = emptyDraft('me@example.com');
    assert.equal(draft.city, 'Philadelphia');
    assert.equal(draft.state, 'Pennsylvania');
    assert.equal(draft.contactEmail, 'me@example.com');
    assert.deepEqual(Object.keys(draftErrors(draft)).sort(), [
      'description',
      'maxCapacity',
      'name',
      'photos',
      'street',
      'venueType',
      'zip',
    ]);
  });

  it('checks each step on its own; preferences are all optional', () => {
    const draft = complete({ zip: '191', photos: [] });
    assert.deepEqual(Object.keys(stepErrors(draft, 0)), ['zip']);
    assert.equal(isStepComplete(draft, 1), true);
    assert.equal(isStepComplete(draft, 2), false);
    assert.equal(isStepComplete(emptyDraft(), 3), true);
    assert.equal(stepOf('photos'), 2);
    assert.equal(stepOf('maxCapacity'), 1);
  });

  it('seated capacity is optional but never above the maximum', () => {
    assert.equal(draftErrors(complete({ seatedCapacity: '' })).seatedCapacity, undefined);
    assert.ok(draftErrors(complete({ seatedCapacity: '61' })).seatedCapacity);
    assert.ok(draftErrors(complete({ maxCapacity: '0' })).maxCapacity);
  });

  it('reads a stored draft defensively', () => {
    const draft = toVenueDraft({ name: 'X', photos: [PHOTO, { kind: 'reference' }], maxCapacity: 40 });
    assert.equal(draft.maxCapacity, '40');
    assert.deepEqual(draft.photos, [PHOTO]);
    assert.equal(draft.city, 'Philadelphia');
  });

  it('makes ids no bundled venue can have', () => {
    const id = newHostVenueId();
    assert.ok(isHostVenueId(id), id);
    assert.equal(isHostVenueId('two-locals'), false);
  });
});

describe('the listing a draft becomes', () => {
  it('previews as organisers will see it', () => {
    const venue = previewVenue(
      ID,
      'host-1',
      complete({ food: ['outside', 'in-house'], arrangement: 'both', eventTypes: ['Workshops'] }),
      'host@example.com',
    );
    assert.equal(venue.name, 'The Back Room');
    assert.equal(venue.display_type, 'Bar or pub');
    assert.equal(venue.neighborhood, 'Center City');
    assert.equal(venue.address, '1520 Sansom St, Philadelphia, PA 19102');
    assert.equal(venue.capacity, 'Up to 60 guests · 30 seated');
    assert.equal(venue.contact, 'host@example.com');
    assert.equal(venue.claim_status, 'claimed');
    assert.deepEqual(venue.gallery, [PHOTO]);
    assert.deepEqual(venue.advertised_event_uses, ['Workshops']);
    assert.deepEqual(hostingLines(venue.hosting!), [
      { label: 'Food', value: 'Available in-house, Outside catering allowed' },
      { label: 'Space', value: 'Both' },
    ]);
  });

  it('summarises the description for cards', () => {
    assert.equal(
      summarise('A bright and airy loft above the bakery. Two rooms.'),
      'A bright and airy loft above the bakery.',
    );
    // Too short to stand alone (an abbreviation, say): keep going.
    assert.equal(summarise('On 3rd St. Opens at nine.'), 'On 3rd St. Opens at nine.');
    assert.equal(summarise('x'.repeat(200)).length, 158);
  });

  it('joins Explore once published, beside the bundled venues', () => {
    const base = [{ ...blankVenue('two-locals'), name: 'Two Locals' }];
    const hosted = toListing(ID, { ownerId: 'host-1', origin: 'host', name: 'The Back Room' });
    const merged = mergeListings(base, [hosted]);
    assert.deepEqual(
      merged.map((venue) => venue.id),
      [ID, 'two-locals'],
    );
    // A claim-style listing for a venue not in the catalogue invents nothing.
    const stray = toListing('gone', { ownerId: 'x', name: 'Gone' });
    assert.equal(mergeListings(base, [stray]).length, 1);
  });
});
