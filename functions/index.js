import { onRequest } from 'firebase-functions/v2/https';

/**
 * Address lookup, proxied.
 *
 * The client used to call the geocoding services directly, which does not
 * survive contact with more than a few people: the rate limits published by
 * these services are per *application*, not per user, so twenty students
 * typing at once is twenty concurrent requests attributed to us. The OSM
 * geocoding policy asks callers to "set up a proxy and also enable caching of
 * requests", and asks that the service be swappable "without requiring a
 * software update" — neither is possible from inside a bundle someone has
 * already downloaded.
 *
 * Behind this one URL:
 *
 *   /api/geocode?q=...   suggestions while typing
 *   /api/address?q=...   one chosen address, resolved and authoritative
 *
 * Two providers, because neither does both jobs. Photon is built for
 * search-as-you-type, which Nominatim's policy forbids building on its public
 * API. The City of Philadelphia's Address Information System is the register
 * of record, and is what the second endpoint trusts — measured against it,
 * Photon puts 4823 Baltimore Ave in 19103 rather than 19143, and 1500 Walnut
 * in 19104 rather than 19102. Wrong ZIPs on listings would be invisible until
 * somebody could not find a venue.
 */

const PHOTON = 'https://photon.komoot.io/api/';
const PHILLY_AIS = 'https://api.phila.gov/ais/v1/search/';

/** Bias, not a fence — Photon returns New Jersey for this box. */
const PHILADELPHIA_BBOX = '-75.2803,39.8670,-74.9558,40.1379';

/** Upstream is donated and best-effort; never hang a person's keystroke on it. */
const UPSTREAM_TIMEOUT_MS = 4000;

/**
 * A day. Addresses do not move, and this is the header Hosting's CDN obeys —
 * which is the cache the policy is really asking for, since it answers repeat
 * queries without the function or the provider seeing them at all.
 */
const CACHE_SECONDS = 86_400;

async function fetchJson(url) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), UPSTREAM_TIMEOUT_MS);
  try {
    const response = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        // Identifying ourselves is a condition of use on both services, and
        // a server-side call has no Referer to identify it.
        'User-Agent': 'TheSpaceFix/1.0 (+https://thespacefix.com)',
      },
    });
    if (!response.ok) return { ok: false, status: response.status };
    return { ok: true, body: await response.json() };
  } catch {
    return { ok: false, status: 504 };
  } finally {
    clearTimeout(timer);
  }
}

/** Block capitals are how the city answers; nobody wants to be shouted at. */
function tidyCase(text) {
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => (/\d/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

function readQuery(request) {
  const raw = typeof request.query.q === 'string' ? request.query.q : '';
  // Capped so a malformed client cannot turn our quota into someone's toy.
  return raw.trim().slice(0, 120);
}

/** Suggestions while someone types. */
async function geocode(query) {
  const typedNumber = (query.match(/^\d+/) ?? [''])[0];
  const url =
    `${PHOTON}?q=${encodeURIComponent(query)}&bbox=${PHILADELPHIA_BBOX}&limit=8&lang=en`;

  const result = await fetchJson(url);
  if (!result.ok) return { error: 'upstream', status: result.status };

  const seen = new Set();
  const suggestions = [];

  for (const feature of result.body?.features ?? []) {
    const props = feature?.properties ?? {};
    const street = props.street ?? props.name;
    if (!props.housenumber || !street) continue;
    if (props.city !== 'Philadelphia') continue;
    // Photon answers "482 balti" with "4800 Spruce Street". Confidently wrong
    // is worse than empty, because it invites a wrong pick.
    if (typedNumber && !String(props.housenumber).startsWith(typedNumber)) continue;

    const line1 = `${props.housenumber} ${street}`;
    if (seen.has(line1)) continue;
    seen.add(line1);

    // The shape the spec asks for: something a person can read in a list.
    suggestions.push({ label: `${line1}, Philadelphia, PA`, line1 });
  }

  return { suggestions };
}

/** One chosen address, checked against the city's own register. */
async function resolveAddress(query) {
  const url = `${PHILLY_AIS}${encodeURIComponent(query)}?include_units=false&page_size=1`;
  const result = await fetchJson(url);

  // 404 is the city's way of saying it has never heard of the place, which is
  // an answer rather than a failure.
  if (!result.ok) return { found: false };

  const feature = result.body?.features?.[0];
  const street = feature?.properties?.street_address;
  if (!street) return { found: false };

  const coordinates = feature.geometry?.coordinates;
  const hasPin =
    Array.isArray(coordinates) &&
    Number.isFinite(coordinates[0]) &&
    Number.isFinite(coordinates[1]);

  return {
    found: true,
    line1: tidyCase(street),
    postalCode: feature.properties.zip_code ?? '',
    // GeoJSON is [longitude, latitude] — the order to get wrong exactly once.
    lat: hasPin ? coordinates[1] : null,
    lng: hasPin ? coordinates[0] : null,
  };
}

export const api = onRequest(
  { region: 'us-central1', cors: false, maxInstances: 5 },
  async (request, response) => {
    const query = readQuery(request);
    if (query.length < 3) {
      response.status(400).json({ error: 'query too short' });
      return;
    }

    const path = request.path.replace(/^\/api/, '');
    const handler =
      path.startsWith('/geocode') ? geocode : path.startsWith('/address') ? resolveAddress : null;

    if (!handler) {
      response.status(404).json({ error: 'unknown endpoint' });
      return;
    }

    const body = await handler(query);

    // Upstream trouble must not be cached; a good answer should be, hard.
    response.set(
      'Cache-Control',
      body.error ? 'no-store' : `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
    );
    response.status(body.error ? 502 : 200).json(body);
  },
);
