import { initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { getStorage } from 'firebase-admin/storage';
import { HttpsError, onCall, onRequest } from 'firebase-functions/v2/https';

initializeApp();

/**
 * The project's Firestore database is named "default" — not the special
 * "(default)" — and the storage bucket is named outright, as firebase.json
 * and .firebaserc explain. Both must match those files.
 */
const DATABASE_ID = 'default';
const BUCKET = 'common-grounds-8eaeb.firebasestorage.app';

/** Matches RECENT_SIGN_IN_MS in src/state/auth.tsx. */
const RECENT_SIGN_IN_SECONDS = 5 * 60;

/**
 * Deletes the caller's own account: their profile document with everything
 * under it (favourites included), their uploaded profile and event photos,
 * and finally the sign-in account itself.
 *
 * Only ever the caller — the uid comes from the verified ID token, never from
 * the request body — and only shortly after a sign-in, so an unattended,
 * signed-in browser is not enough to delete someone.
 *
 * Data goes first and the account last: if anything fails part-way, the
 * person can still sign in and try again, rather than being left with data
 * they can no longer reach.
 *
 * Conversations, event pages and concierge requests from the earlier product
 * involve other people and are left in place.
 */
export const deleteAccount = onCall(
  { region: 'us-central1', maxInstances: 5 },
  async (request) => {
    const uid = request.auth?.uid;
    if (!uid) {
      throw new HttpsError('unauthenticated', 'Sign in to delete your account.');
    }

    const authTime = Number(request.auth.token.auth_time ?? 0);
    if (Date.now() / 1000 - authTime > RECENT_SIGN_IN_SECONDS) {
      throw new HttpsError('failed-precondition', 'Sign in again to delete your account.');
    }

    // The profile and every subcollection under it, favourites included.
    const db = getFirestore(DATABASE_ID);
    await db.recursiveDelete(db.doc(`users/${uid}`));

    // users/{uid}/avatar.jpg and users/{uid}/events/*.
    await getStorage().bucket(BUCKET).deleteFiles({ prefix: `users/${uid}/` });

    await getAuth().deleteUser(uid);
    return { deleted: true };
  },
);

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
 * One endpoint:
 *
 *   /api/address?q=...   one chosen address, resolved and authoritative
 *
 * Suggestions are not here. They come from a list of every Philadelphia street
 * that ships in the bundle, so nothing is asked of anyone while someone types
 * — see src/lib/street-index.ts. That leaves this called once per address a
 * person actually picks, which is low enough traffic that the proxy is now for
 * swappability and caching rather than for survival.
 *
 * The City of Philadelphia's Address Information System is the register of
 * record. The geocoder tried before it put 4823 Baltimore Ave in 19103 rather
 * than 19143; wrong ZIPs on listings would be invisible until somebody could
 * not find a venue.
 */

const PHILLY_AIS = 'https://api.phila.gov/ais/v1/search/';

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
        // Identifying ourselves is a condition of use, and
        // a server-side call has no Referer to identify it.
        'User-Agent': 'Dibs/1.0 (+https://godibz.com)',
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

    if (!request.path.replace(/^\/api/, '').startsWith('/address')) {
      response.status(404).json({ error: 'unknown endpoint' });
      return;
    }

    const body = await resolveAddress(query);

    // Upstream trouble must not be cached; a good answer should be, hard.
    response.set(
      'Cache-Control',
      body.error ? 'no-store' : `public, max-age=${CACHE_SECONDS}, s-maxage=${CACHE_SECONDS}`,
    );
    response.status(body.error ? 502 : 200).json(body);
  },
);
