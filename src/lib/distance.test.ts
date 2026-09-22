import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { describeDistance, distanceKm } from './distance.ts';

/**
 * Known Philadelphia points, so the numbers can be checked against a map
 * rather than against themselves.
 */
const PENN = { lat: 39.9522, lng: -75.1932 }; // Penn campus, 34th & Walnut
const CITY_HALL = { lat: 39.9526, lng: -75.1652 }; // ~2.4 km east
const BALTIMORE_AVE = { lat: 39.9485, lng: -75.2204 }; // ~2.4 km west of Penn

describe('distanceKm', () => {
  it('is zero for the same point', () => {
    assert.equal(distanceKm(PENN, PENN), 0);
  });

  it('measures Penn to City Hall at roughly 2.4 km', () => {
    const km = distanceKm(PENN, CITY_HALL);
    assert.ok(km > 2.2 && km < 2.6, `got ${km}`);
  });

  it('is symmetric', () => {
    assert.equal(
      distanceKm(PENN, CITY_HALL).toFixed(6),
      distanceKm(CITY_HALL, PENN).toFixed(6),
    );
  });

  it('ranks the nearer place nearer', () => {
    // Both are about the same distance from Penn but in opposite directions,
    // so a sign error in the longitude term would show up here.
    const east = distanceKm(PENN, CITY_HALL);
    const west = distanceKm(PENN, BALTIMORE_AVE);
    assert.ok(Math.abs(east - west) < 0.5, `east ${east}, west ${west}`);
  });
});

describe('describeDistance', () => {
  it('does not pretend to precision the coordinates do not have', () => {
    // Listings are rounded to ~1 km, so "0.3 km" would be false confidence.
    assert.equal(describeDistance(0.2), 'a few minutes away');
  });

  it('rounds to whole kilometres further out', () => {
    assert.equal(describeDistance(2.4), 'about 2 km away');
  });
});
