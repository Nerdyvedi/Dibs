import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import { mergeListings, toListing } from './listing-model.ts';
import { applyVenueRecord, mergeCatalogue, toVenueRecord } from './venue-records.ts';
import { searchVenues, type VenueCatalogue } from './venues.ts';

const catalogue = JSON.parse(
  readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'),
) as VenueCatalogue;
const VENUES = catalogue.spaces;
const twoLocals = VENUES.find((venue) => venue.id === 'two-locals')!;

const created = toVenueRecord('the-loft-a1b2c3', {
  origin: 'admin',
  archived: false,
  name: 'The Loft',
  displayType: 'Event loft',
  neighborhood: 'Old City',
  purposeSummary: 'A bright loft for book launches.',
  description: 'Second floor.',
  address: '5 Main St',
  capacity: 'Up to 60',
  phone: '',
  email: 'hello@loft.example',
  website: 'https://loft.example',
  amenities: ['Projector'],
  eventUses: ['Book launches'],
});

describe('venue records', () => {
  it('add the venues the team created, searchable like any other', () => {
    const merged = mergeCatalogue(VENUES, [created]);
    assert.equal(merged.length, VENUES.length + 1);
    const loft = merged.find((venue) => venue.id === 'the-loft-a1b2c3')!;
    assert.equal(loft.name, 'The Loft');
    assert.equal(loft.contact, 'hello@loft.example');
    assert.equal(loft.phone, null);
    assert.equal(loft.claim_status, 'unclaimed');
    assert.deepEqual(loft.gallery, [], 'no bundled photo to fall back on');
    assert.deepEqual(searchVenues(merged, 'book launch').map((v) => v.id), ['the-loft-a1b2c3']);
  });

  it('correct a bundled venue field by field, leaving the rest of its research alone', () => {
    const record = toVenueRecord('two-locals', { origin: 'catalogue', phone: '215-555-0100' });
    const venue = applyVenueRecord(twoLocals, record);
    assert.equal(venue.phone, '215-555-0100');
    assert.equal(venue.detail, twoLocals.detail);
    assert.equal(venue.capacity_attribution, twoLocals.capacity_attribution);
    assert.equal(venue.gallery, undefined, 'the bundled photo stays');
  });

  it('keep the hide-from-public promise for archived venues', () => {
    const archived = toVenueRecord('two-locals', { origin: 'catalogue', archived: true });
    assert.ok(!mergeCatalogue(VENUES, [archived]).some((venue) => venue.id === 'two-locals'));
    const all = mergeCatalogue(VENUES, [archived], { includeArchived: true });
    assert.equal(all.find((venue) => venue.id === 'two-locals')?.archived, true);
  });

  it('never invent a listing from a stray or nameless record', () => {
    const stray = toVenueRecord('nowhere', { origin: 'catalogue', name: 'Nowhere' });
    const nameless = toVenueRecord('blank-a1b2c3', { origin: 'admin' });
    assert.equal(mergeCatalogue(VENUES, [stray, nameless]).length, VENUES.length);
  });

  it('give way to the owner once a venue is claimed', () => {
    const listing = toListing('the-loft-a1b2c3', { ownerId: 'owner-1', name: 'Owner’s Loft' });
    const merged = mergeListings(mergeCatalogue(VENUES, [created]), [listing]);
    const loft = merged.find((venue) => venue.id === 'the-loft-a1b2c3')!;
    assert.equal(loft.name, 'Owner’s Loft');
    assert.equal(loft.claim_status, 'claimed');
  });

  it('trust nothing in a public document', () => {
    const record = toVenueRecord('x', {
      name: 42,
      amenities: ['ok', 7],
      photos: [{ kind: 'upload', url: 'u', path: 'p' }, { kind: 'bad' }],
    });
    assert.deepEqual(record.fields, { amenities: ['ok'] });
    assert.deepEqual(record.photos, [{ kind: 'upload', url: 'u', path: 'p' }]);
    assert.equal(record.origin, 'catalogue');
  });
});
