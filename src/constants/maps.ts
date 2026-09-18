/**
 * OpenStreetMap, used under the OSMF tile and geocoding policies:
 *   https://operations.osmfoundation.org/policies/tiles/
 *   https://operations.osmfoundation.org/policies/nominatim/
 *
 * Both are donated, best-effort services with real limits, and both are read
 * as requirements here rather than suggestions:
 *
 *   - Attribution is displayed on the map and never hidden behind a toggle.
 *   - Tiles come from the exact documented host, and only for the viewport
 *     someone is looking at. Nothing is prefetched or pre-seeded.
 *   - Geocoding happens once, on an explicit tap, never as you type — the
 *     policy forbids building autocomplete on the public API.
 *   - Only the ZIP code is ever sent. The street address is not: the policy
 *     asks callers not to submit personal data, and for a living room or a
 *     backyard the street address is exactly that. The precise pin is set by
 *     hand and goes straight to our own private document.
 *
 * Both policies also ask that these URLs be swappable without a code change.
 * They are constants rather than literals for that reason; on the web a
 * redeploy is the switch, since the bundle is served fresh.
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Recommended by the tile policy, so a wrong map is reportable upstream. */
export const OSM_FIXTHEMAP_URL = 'https://www.openstreetmap.org/fixthemap';

export const NOMINATIM_SEARCH_URL = 'https://nominatim.openstreetmap.org/search';

/**
 * Photon, for the suggestions that appear while someone types.
 *
 * A separate service to Nominatim on purpose: Nominatim's policy forbids
 * building autocomplete on its public API, while Photon exists to do exactly
 * that. Its terms ask callers to be fair and warn that extensive use will be
 * throttled and that availability is not guaranteed, so requests are debounced,
 * the previous one is cancelled, and a failure degrades to typing by hand.
 *   https://photon.komoot.io/
 */
export const PHOTON_SEARCH_URL = 'https://photon.komoot.io/api/';

/**
 * A bias, not a fence. Photon happily returns Camden and Pennsauken for a
 * Philadelphia bounding box, so results are filtered again on the way in.
 */
export const PHILADELPHIA_BBOX = '-75.2803,39.8670,-74.9558,40.1379';

/**
 * The City of Philadelphia's Address Information System, which is what turns a
 * suggestion into an address we can trust.
 *
 * Photon's Philadelphia postcodes are wrong often enough to disqualify it as a
 * source of record — it puts 4823 Baltimore Ave in 19103 rather than 19143,
 * and 1500 Walnut in 19104 rather than 19102. AIS is the city's own register:
 * it normalizes the street, returns the real ZIP, and geocodes to the property
 * parcel rather than interpolating along the street.
 *
 * It resolves rather than suggests — a house number and a recognisable street
 * are required, and "4823 balt" is a 404 — which is why it sits behind the
 * suggestions instead of driving them.
 */
export const PHILLY_AIS_SEARCH_URL = 'https://api.phila.gov/ais/v1/search/';

/** Where the map opens before anything is known: Philadelphia, city scale. */
export const DEFAULT_MAP_CENTER = { lat: 39.9526, lng: -75.1652 };
export const DEFAULT_MAP_ZOOM = 12;
/** Close enough to pick out a single building once a ZIP has been found. */
export const PINNED_MAP_ZOOM = 17;
