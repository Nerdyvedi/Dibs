import { NOMINATIM_SEARCH_URL } from '@/constants/maps';

export type LatLng = { lat: number; lng: number };

/**
 * Cache, because the geocoding policy asks for one and because a handful of
 * Philadelphia ZIPs will cover almost every listing we ever take.
 *
 * In memory only: it is small, and a session is the right lifetime for it.
 */
const zipCache = new Map<string, LatLng | null>();

/**
 * Roughly where a ZIP code is, to open the map somewhere useful.
 *
 * Deliberately the ZIP and nothing else. Sending "4823 Baltimore Ave" would
 * hand someone's home address to a third-party service, which the Nominatim
 * policy asks callers not to do and which contradicts the promise this app
 * makes to hosts. A ZIP covers thousands of people and identifies nobody.
 *
 * Returns null rather than throwing: failing to centre a map is a minor
 * inconvenience, not an error worth interrupting the flow for. The host can
 * still pan to their door.
 */
export async function locateZip(zip: string): Promise<LatLng | null> {
  const key = zip.trim();
  if (!/^\d{5}$/.test(key)) return null;

  const cached = zipCache.get(key);
  if (cached !== undefined) return cached;

  try {
    // A structured query rather than free text, so there is no chance of a
    // street or a venue name being included by accident.
    const url = `${NOMINATIM_SEARCH_URL}?postalcode=${key}&country=us&format=jsonv2&limit=1`;
    const response = await fetch(url, { headers: { Accept: 'application/json' } });
    if (!response.ok) throw new Error(String(response.status));

    const results = (await response.json()) as { lat?: string; lon?: string }[];
    const first = results[0];
    const lat = first?.lat ? Number.parseFloat(first.lat) : NaN;
    const lng = first?.lon ? Number.parseFloat(first.lon) : NaN;

    const found = Number.isFinite(lat) && Number.isFinite(lng) ? { lat, lng } : null;
    zipCache.set(key, found);
    return found;
  } catch {
    // Not cached on failure — a network blip should not poison the ZIP for
    // the rest of the session.
    return null;
  }
}
