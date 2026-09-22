import type { LatLng } from '@/types';

const EARTH_RADIUS_KM = 6371;

function toRadians(degrees: number): number {
  return (degrees * Math.PI) / 180;
}

/**
 * Great-circle distance in kilometres.
 *
 * Only ever used to rank listings against "somewhere near here", over a few
 * kilometres inside one city, so the haversine formula is far more precision
 * than the inputs deserve — the coordinates it compares are deliberately
 * rounded to about a kilometre. It is here because it is exact, short, and
 * has no edge cases worth debugging later.
 */
export function distanceKm(from: LatLng, to: LatLng): number {
  const dLat = toRadians(to.lat - from.lat);
  const dLng = toRadians(to.lng - from.lng);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(from.lat)) * Math.cos(toRadians(to.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
}

/** "1.2 km away", or "round the corner" when the rounding makes it moot. */
export function describeDistance(km: number): string {
  if (km < 0.6) return 'a few minutes away';
  if (km < 1.5) return 'about 1 km away';
  return `about ${Math.round(km)} km away`;
}
