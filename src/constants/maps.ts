/**
 * OpenStreetMap map tiles, used under the OSMF tile usage policy:
 *   https://operations.osmfoundation.org/policies/tiles/
 *
 * A donated, best-effort service with real limits, read as requirements here
 * rather than suggestions:
 *
 *   - Attribution is displayed on the map and never hidden behind a toggle.
 *   - Tiles come from the exact documented host, and only for the viewport
 *     someone is looking at. Nothing is prefetched or pre-seeded.
 *
 * Tiles are all we take. There is no geocoding against OSM any more: street
 * suggestions come from a list of Philadelphia streets in the bundle, and the
 * one address lookup goes to the city's own register. So no street address is
 * ever sent to a donated service — which the geocoding policy asked of us
 * anyway, since for a living room or a backyard that address is personal data.
 *
 * The policy also asks that the tile URL be swappable without a code change.
 * It is a constant for that reason; on the web a redeploy is the switch, since
 * the bundle is served fresh.
 */
export const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';

export const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';

/** Recommended by the tile policy, so a wrong map is reportable upstream. */
export const OSM_FIXTHEMAP_URL = 'https://www.openstreetmap.org/fixthemap';

/**
 * The City of Philadelphia's Address Information System, which is what turns a
 * suggestion into an address we can trust.
 *
 * AIS is the city's own register: it normalizes the street, returns the real
 * ZIP, and geocodes to the property parcel rather than interpolating along the
 * street. The geocoder used before it got Philadelphia ZIPs wrong often enough
 * to disqualify it as a source of record — 4823 Baltimore Ave as 19103 rather
 * than 19143 — which is why suggestions now come from a local street list and
 * this is the only thing ever asked about an address.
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
