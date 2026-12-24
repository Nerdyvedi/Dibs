/**
 * Venue listings for the discovery homepage.
 *
 * The ten Philadelphia listings arrive as research seed data
 * (`src/data/venues.json`) in a different shape from the Firestore `Space`
 * model, and they stay in that shape: the JSON is the vetted source, and
 * re-mapping it would be one more place for a fact to drift. Everything here
 * is pure — no React Native, no Firestore — so it runs under `node --test`.
 */

export type ClaimStatus = 'claimed' | 'unclaimed';

export type VenueSource = { field: string; url: string };

/** One published space, exactly as `venues.json` records it. */
export type Venue = {
  id: string;
  name: string;
  neighborhood: string;
  type: string;
  display_type: string;
  address: string;
  website: string;
  phone: string | null;
  /** A public business email when there is one. */
  contact: string | null;
  /** The venue's own event-enquiry page, when it has one. */
  contact_url: string | null;
  detail: string;
  /** Exact published figure; null when unknown or sources disagree. */
  capacity: string | null;
  capacity_on_card: string | null;
  capacity_attribution: string | null;
  event_hire: string;
  purpose_summary: string;
  advertised_event_uses: string[];
  purpose_source_note: string;
  source: string;
  sources: VenueSource[];
  photo: string;
  photo_asset: string;
  photo_source: string | null;
  photo_credit: string | null;
  photo_permission: string;
  image_match_status: string;
  claim_status: ClaimStatus;
  publication_status: string;
  checked_on: string;
  audit_notes: string;

  // Present only once an owner has claimed the venue and its listing is
  // theirs; see applyListing in listing-model.ts. Never in venues.json.

  /**
   * The owner's gallery, cover first. Absent means the bundled reference
   * photo; empty means the owner has removed every photo.
   */
  gallery?: VenueImage[];
  /** What the space offers, in the owner's words. */
  amenities?: string[];
  /** uid of the account that claimed it. */
  owner_id?: string;
  /** How a host who added the venue themselves likes to run events. */
  hosting?: HostingPreferences;

  // Present only when the Dibs team keeps a record for the venue; see
  // venue-records.ts. Never in venues.json.

  /** Taken off the public site by the team; the admin portal still lists it. */
  archived?: boolean;
  /** 'admin' for a venue the team created, 'catalogue' for a bundled one. */
  origin?: 'admin' | 'catalogue';
};

/**
 * A host's preferences for running events, as option keys (labels live in
 * new-venue-model.ts). Every part is optional; empty means not said.
 */
export type HostingPreferences = {
  food: string[];
  drinks: string[];
  arrangement: string;
  pricing: string[];
  notes: string;
};

/** A listing photo: the bundled reference photograph, or an uploaded one. */
export type VenueImage = { kind: 'reference' } | { kind: 'upload'; url: string; path: string };

export type VenueCatalogue = {
  market: string;
  checked_on: string;
  spaces: Venue[];
};

export function isClaimed(venue: Pick<Venue, 'claim_status'>): boolean {
  return venue.claim_status === 'claimed';
}

/**
 * Default order: claimed before unclaimed, then alphabetical, with the id as
 * a final tie-breaker so the grid never reshuffles between renders.
 */
export function sortVenues<T extends Pick<Venue, 'id' | 'name' | 'claim_status'>>(
  venues: readonly T[],
): T[] {
  return [...venues].sort(
    (a, b) =>
      Number(isClaimed(b)) - Number(isClaimed(a)) ||
      a.name.localeCompare(b.name, 'en') ||
      a.id.localeCompare(b.id, 'en'),
  );
}

// ——— Search ————————————————————————————————————————————————

/** Lower case, accents removed, punctuation turned into spaces. */
export function normalizeText(text: string): string {
  return text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9 ]+/g, ' ')
    .trim();
}

/**
 * Simple singular form, so "parties" finds "party" and "meetings" finds
 * "meeting". Short words are left alone: stripping the "s" from "bus" or
 * "gas" would make them match far too much.
 */
export function stem(word: string): string {
  if (word.length <= 4) return word;
  return word.replace(/ies$/, 'y').replace(/s$/, '');
}

function words(text: string): string[] {
  return normalizeText(text).split(/\s+/).filter(Boolean).map(stem);
}

/** The meaningful terms of a query, normalised and stemmed. */
export function queryTerms(query: string): string[] {
  return words(query);
}

/** Every field a search looks at. Source data alone decides what matches. */
function searchableText(venue: Venue): string {
  return [
    venue.name,
    venue.neighborhood,
    venue.display_type,
    venue.type,
    venue.purpose_summary,
    venue.detail,
    ...venue.advertised_event_uses,
  ].join(' ');
}

/**
 * Lexical keyword match: every term in the query has to appear in, or as
 * part of, some word of the listing. Not semantic search, and a match says
 * the listing mentions the words — not that the venue is available for them.
 */
export function matchesVenue(venue: Venue, query: string): boolean {
  const terms = queryTerms(query);
  if (terms.length === 0) return true;
  const haystack = words(searchableText(venue));
  return terms.every((term) => haystack.some((token) => token.includes(term)));
}

/** Matching venues in default order. An empty query returns them all. */
export function searchVenues(venues: readonly Venue[], query: string): Venue[] {
  return sortVenues(venues.filter((venue) => matchesVenue(venue, query)));
}

// ——— Display ——————————————————————————————————————————————

export function venueCountLabel(count: number): string {
  return `${count} ${count === 1 ? 'venue' : 'venues'}`;
}

/** "Neighbourhood · Display type", the second line of every card. */
/**
 * A venue's own page. An invitation token, when given, rides along so the
 * owner it was sent to sees the way to claim the listing.
 */
export function venuePath(venueId: string, invite?: string): string {
  const path = `/spaces/${encodeURIComponent(venueId)}`;
  return invite ? `${path}?invite=${encodeURIComponent(invite)}` : path;
}

export function venueMeta(venue: Pick<Venue, 'neighborhood' | 'display_type' | 'type'>): string {
  return `${venue.neighborhood} · ${venue.display_type || venue.type}`;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** The public business email, only when the contact field really is one. */
export function publicEmail(venue: Pick<Venue, 'contact'>): string | null {
  return venue.contact && EMAIL.test(venue.contact) ? venue.contact : null;
}

/** A `tel:` link: digits and a leading plus only. */
export function telHref(phone: string): string {
  return `tel:${phone.replace(/[^\d+]/g, '')}`;
}

export function mapsHref(address: string): string {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

/** The enquiry page, when it is a different page from the website. */
export function distinctEnquiryUrl(venue: Pick<Venue, 'contact_url' | 'website'>): string | null {
  return venue.contact_url && venue.contact_url !== venue.website ? venue.contact_url : null;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2026-12-17" → "17 December 2026". Anything else is shown as given. */
export function formatCheckedOn(isoDate: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(isoDate);
  if (!match) return isoDate;
  const month = MONTHS[Number(match[2]) - 1];
  if (!month) return isoDate;
  return `${Number(match[3])} ${month} ${match[1]}`;
}
