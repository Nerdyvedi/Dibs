import {
  PHILADELPHIA_BBOX,
  PHILLY_AIS_SEARCH_URL,
  PHOTON_SEARCH_URL,
} from '@/constants/maps';
import type { LatLng } from '@/lib/geocode';

/** One row in the dropdown. `label` is what a person reads and picks. */
export type AddressSuggestion = {
  label: string;
  houseNumber: string;
  street: string;
};

/**
 * The city's register answers in block capitals — "4823 BALTIMORE AVE" — which
 * is correct and reads like a shout in a form someone is filling in.
 *
 * Tokens containing a digit are left alone, because "4TH" title-cased becomes
 * "4Th". Everything else gets one capital.
 */
export function tidyCase(text: string): string {
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => (/\d/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

/** What a picked suggestion becomes once the city has confirmed it. */
export type ResolvedAddress = {
  /** Normalized by the city, e.g. "4823 BALTIMORE AVE". */
  line1: string;
  postalCode: string;
  /** The property parcel, which is a better pin than a point on the street. */
  pin: LatLng | null;
};

type PhotonFeature = {
  properties?: {
    housenumber?: string;
    street?: string;
    name?: string;
    city?: string;
    postcode?: string;
  };
};

/**
 * Suggestions while someone types, from Photon.
 *
 * Only addresses with both a house number and a street survive: a bare street
 * name is not something a host can pick, and a neighbourhood is noise here.
 * Results are also filtered to Philadelphia, because the bounding box is a
 * bias rather than a fence and New Jersey leaks through it.
 *
 * Duplicates are collapsed — Photon returns the same corner three times when
 * three OSM objects share it.
 */
export async function suggestAddresses(
  query: string,
  signal?: AbortSignal,
): Promise<AddressSuggestion[]> {
  const trimmed = query.trim();
  // Below this there is nothing to go on, and it wastes someone's quota.
  if (trimmed.length < 3) return [];

  /**
   * The house number the person has typed so far, if they led with one.
   *
   * Photon is fuzzy enough to answer "482 balti" with "4800 Spruce Street",
   * which is confidently wrong — a worse outcome than an empty list, because
   * it invites a wrong pick. If a number was typed, every suggestion has to
   * start with it.
   */
  const typedNumber = (trimmed.match(/^\d+/) ?? [''])[0];

  const url =
    `${PHOTON_SEARCH_URL}?q=${encodeURIComponent(trimmed)}` +
    `&bbox=${PHILADELPHIA_BBOX}&limit=8&lang=en`;

  const response = await fetch(url, { signal, headers: { Accept: 'application/json' } });
  if (!response.ok) throw new Error(`Photon ${response.status}`);

  const body = (await response.json()) as { features?: PhotonFeature[] };
  const seen = new Set<string>();
  const suggestions: AddressSuggestion[] = [];

  for (const feature of body.features ?? []) {
    const props = feature.properties ?? {};
    const street = props.street ?? props.name;
    if (!props.housenumber || !street) continue;
    if (props.city !== 'Philadelphia') continue;
    if (typedNumber && !props.housenumber.startsWith(typedNumber)) continue;

    const label = `${props.housenumber} ${street}`;
    if (seen.has(label)) continue;
    seen.add(label);

    suggestions.push({ label, houseNumber: props.housenumber, street });
  }

  return suggestions;
}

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
