import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, it } from 'node:test';

import {
  distinctEnquiryUrl,
  formatCheckedOn,
  mapsHref,
  matchesVenue,
  normalizeText,
  publicEmail,
  searchVenues,
  sortVenues,
  stem,
  telHref,
  venueCountLabel,
  venuePath,
  type Venue,
  type VenueCatalogue,
} from './venues.ts';

/** The real seed data, read the way the app imports it. */
const catalogue = JSON.parse(
  readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'),
) as VenueCatalogue;
const VENUES = catalogue.spaces;

const ids = (venues: Venue[]) => venues.map((venue) => venue.id);

describe('seed data', () => {
  it('has exactly the ten supplied venues, all unclaimed, with stable ids', () => {
    assert.deepEqual(ids(VENUES).sort(), [
      '1916-cobbs-creek',
      'bloomsday-private',
      'dock-street',
      'front-street-liaison',
      'high-street-back-room',
      'mural-city',
      'philly-brewing',
      'starbolt',
      'time-peace',
      'two-locals',
    ]);
    assert.ok(VENUES.every((venue) => venue.claim_status === 'unclaimed'));
  });

  it('gives every venue its own local photo, named after its id', () => {
    for (const venue of VENUES) {
      assert.equal(venue.photo_asset, `assets/venues/${venue.id}.webp`);
    }
  });

  it('only puts a capacity on a card when a published figure exists', () => {
    for (const venue of VENUES) {
      if (venue.capacity_on_card) assert.ok(venue.capacity, venue.id);
    }
    const withCapacity = VENUES.filter((venue) => venue.capacity_on_card).map((v) => v.id);
    assert.deepEqual(withCapacity.sort(), [
      'bloomsday-private',
      'high-street-back-room',
      'philly-brewing',
      'time-peace',
    ]);
  });
});

describe('normalizeText and stem', () => {
  it('drops case, accents and punctuation', () => {
    assert.equal(normalizeText('  Café & Gallery!  '), 'cafe   gallery');
    assert.equal(normalizeText('Star|Bolt'), 'star bolt');
  });

  it('turns simple plurals singular, and leaves short words alone', () => {
    assert.equal(stem('parties'), 'party');
    assert.equal(stem('meetings'), 'meeting');
    assert.equal(stem('party'), 'party');
    assert.equal(stem('bars'), 'bars');
  });
});

describe('searchVenues on the real listings', () => {
  it('returns all ten in alphabetical order for an empty query', () => {
    const all = searchVenues(VENUES, '');
    assert.equal(all.length, 10);
    assert.deepEqual(ids(all), ids(sortVenues(VENUES)));
    assert.equal(all[0].id, '1916-cobbs-creek');
    assert.equal(all[9].id, 'two-locals');
  });

  it('treats punctuation-only input as no query', () => {
    assert.equal(searchVenues(VENUES, ' !? ').length, 10);
  });

  it('"birthday party" finds the three venues that advertise birthdays', () => {
    assert.deepEqual(ids(searchVenues(VENUES, 'birthday party')), [
      '1916-cobbs-creek',
      'philly-brewing',
      'two-locals',
    ]);
  });

  it('matches plurals both ways', () => {
    assert.deepEqual(
      ids(searchVenues(VENUES, 'Birthday Parties')),
      ids(searchVenues(VENUES, 'birthday party')),
    );
  });

  it('"meeting" finds venues whose own content mentions meetings', () => {
    assert.deepEqual(ids(searchVenues(VENUES, 'meeting')), [
      '1916-cobbs-creek',
      'bloomsday-private',
    ]);
  });

  it('finds a venue by name, ignoring accents and punctuation', () => {
    assert.deepEqual(ids(searchVenues(VENUES, 'bloomsday')), ['bloomsday-private']);
    assert.deepEqual(ids(searchVenues(VENUES, 'star bolt')), ['starbolt']);
    assert.deepEqual(ids(searchVenues(VENUES, 'TIME & PEACE')), ['time-peace']);
  });

  it('finds by neighbourhood', () => {
    assert.deepEqual(ids(searchVenues(VENUES, 'fishtown')), [
      'dock-street',
      'front-street-liaison',
      'mural-city',
      'starbolt',
    ]);
  });

  it('requires every term to match', () => {
    assert.deepEqual(ids(searchVenues(VENUES, 'fishtown wine')), ['mural-city']);
    assert.deepEqual(searchVenues(VENUES, 'birthday zeppelin'), []);
  });

  it('returns nothing for an unrelated word', () => {
    assert.deepEqual(searchVenues(VENUES, 'zeppelin'), []);
  });

  it('does not match on fields outside the searchable set', () => {
    // The address and audit notes are not searched: Mural City Cellars is on
    // Frankford Avenue, but nothing it publishes about itself says so.
    const venue = VENUES.find((v) => v.id === 'mural-city')!;
    assert.ok(venue.address.includes('Frankford'));
    assert.equal(matchesVenue(venue, 'Frankford'), false);
  });
});

describe('sortVenues', () => {
  it('puts claimed venues first, then alphabetical', () => {
    const sorted = sortVenues([
      { id: 'b', name: 'Bravo', claim_status: 'unclaimed' as const },
      { id: 'z', name: 'Zulu', claim_status: 'claimed' as const },
      { id: 'a', name: 'Alpha', claim_status: 'unclaimed' as const },
    ]);
    assert.deepEqual(
      sorted.map((v) => v.id),
      ['z', 'a', 'b'],
    );
  });
});

describe('display helpers', () => {
  it('counts venues with the right plural', () => {
    assert.equal(venueCountLabel(0), '0 venues');
    assert.equal(venueCountLabel(1), '1 venue');
    assert.equal(venueCountLabel(10), '10 venues');
  });

  it('only treats a real address as an email', () => {
    assert.equal(publicEmail({ contact: 'info@example.com' }), 'info@example.com');
    assert.equal(publicEmail({ contact: 'https://example.com/form' }), null);
    assert.equal(publicEmail({ contact: null }), null);
  });

  it('builds tel and maps links', () => {
    assert.equal(telHref('267-319-8018'), 'tel:2673198018');
    assert.equal(
      mapsHref('414 South 2nd Street, Philadelphia'),
      'https://www.google.com/maps/search/?api=1&query=414%20South%202nd%20Street%2C%20Philadelphia',
    );
  });

  it('shows the enquiry link only when it differs from the website', () => {
    assert.equal(distinctEnquiryUrl({ website: 'https://a', contact_url: 'https://a' }), null);
    assert.equal(distinctEnquiryUrl({ website: 'https://a', contact_url: 'https://b' }), 'https://b');
    assert.equal(distinctEnquiryUrl({ website: 'https://a', contact_url: null }), null);
  });

  it('formats the checked date', () => {
    assert.equal(formatCheckedOn('2026-12-17'), '17 December 2026');
    assert.equal(formatCheckedOn('soon'), 'soon');
  });
});

describe('venuePath', () => {
  it('is the venue page, carrying an invitation when there is one', () => {
    assert.equal(venuePath('two-locals'), '/spaces/two-locals');
    assert.equal(venuePath('two-locals', 'tok_en'), '/spaces/two-locals?invite=tok_en');
    assert.equal(venuePath('a b'), '/spaces/a%20b');
  });
});
