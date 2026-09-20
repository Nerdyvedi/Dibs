import { PHILLY_AIS_SEARCH_URL } from '@/constants/maps';
import type { LatLng } from '@/lib/geocode';
import { tidyCase } from '@/lib/street-index';

/** What a picked suggestion becomes once the city has confirmed it. */
export type ResolvedAddress = {
  /** Normalized by the city, e.g. "4823 BALTIMORE AVE". */
  line1: string;
  postalCode: string;
  /** The property parcel, which is a better pin than a point on the street. */
  pin: LatLng | null;
};

type AisFeature = {
  properties?: { street_address?: string; zip_code?: string };
  geometry?: { coordinates?: [number, number] };
};

/**
 * Turn a suggestion into an address of record, using the city's register.
 *
 * Returns null when Philadelphia has never heard of it, which is a real
 * answer worth having: a typo, a demolished building, or somewhere outside the
 * city. The caller keeps what was typed and lets the person finish by hand
 * rather than blocking them on our inability to confirm it.
 */
export async function resolvePhiladelphiaAddress(
  text: string,
  signal?: AbortSignal,
): Promise<ResolvedAddress | null> {
  const trimmed = text.trim();
  if (!trimmed) return null;

  try {
    const url = `${PHILLY_AIS_SEARCH_URL}${encodeURIComponent(trimmed)}?include_units=false&page_size=1`;
    const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
    // 404 is the documented "no such address", not a failure to report.
    if (!response.ok) return null;

    const body = (await response.json()) as { features?: AisFeature[] };
    const first = body.features?.[0];
    if (!first?.properties?.street_address) return null;

    // GeoJSON is [longitude, latitude] — the order to get wrong once.
    const coordinates = first.geometry?.coordinates;
    const pin =
      coordinates && Number.isFinite(coordinates[0]) && Number.isFinite(coordinates[1])
        ? { lat: coordinates[1], lng: coordinates[0] }
        : null;

    return {
      line1: tidyCase(first.properties.street_address),
      postalCode: first.properties.zip_code ?? '',
      pin,
    };
  } catch (error) {
    if (error instanceof Error && error.name === 'AbortError') throw error;
    return null;
  }
}
