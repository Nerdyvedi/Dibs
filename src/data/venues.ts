import type { ImageSource } from 'expo-image';

import { sortVenues, type Venue, type VenueCatalogue } from '@/lib/venues';

import catalogue from './venues.json';

/**
 * The ten research-seeded Philadelphia listings, in default order.
 *
 * `venues.json` is the canonical, source-checked record supplied with the
 * design handoff. Keep it as delivered: correct it there, never by overriding
 * fields here. Its listings are all unclaimed — no venue has joined Dibs.
 */
export const VENUES: Venue[] = sortVenues((catalogue as VenueCatalogue).spaces);

export function findVenue(id: string): Venue | undefined {
  return VENUES.find((venue) => venue.id === id);
}

/**
 * The supplied reference photograph for each venue, bundled locally.
 *
 * PRIVATE REVIEW ONLY. Publication rights have not been obtained for any of
 * these, and three (Mural City Cellars, Time & Peace, Two Locals) still need
 * exact-image reconfirmation — see `photo-review.json`. Do not deploy them
 * publicly until both gates are cleared.
 *
 * Keyed by id, never by position, so a photo can only ever appear on its own
 * venue. A venue missing from this map shows the neutral placeholder.
 */
const PHOTOS: Record<string, ImageSource> = {
  '1916-cobbs-creek': require('@/assets/venues/dibs/1916-cobbs-creek.webp'),
  'bloomsday-private': require('@/assets/venues/dibs/bloomsday-private.webp'),
  'dock-street': require('@/assets/venues/dibs/dock-street.webp'),
  'front-street-liaison': require('@/assets/venues/dibs/front-street-liaison.webp'),
  'high-street-back-room': require('@/assets/venues/dibs/high-street-back-room.webp'),
  'mural-city': require('@/assets/venues/dibs/mural-city.webp'),
  'philly-brewing': require('@/assets/venues/dibs/philly-brewing.webp'),
  starbolt: require('@/assets/venues/dibs/starbolt.webp'),
  'time-peace': require('@/assets/venues/dibs/time-peace.webp'),
  'two-locals': require('@/assets/venues/dibs/two-locals.webp'),
};

export function venuePhoto(id: string): ImageSource | undefined {
  return PHOTOS[id];
}
