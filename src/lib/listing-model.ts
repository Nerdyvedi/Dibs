/**
 * A claimed space's listing: its shape in Firestore, how it is laid over the
 * bundled venue data, and the edits an owner makes to it. Pure — no Firebase,
 * no React Native — so `npm test` covers all of it.
 *
 * The checks that hold are in functions/onboarding.js. The limits here mirror
 * them so the form can say so before a save is refused; change both together.
 */

import { blankVenue } from './venue-records.ts';
import { sortVenues, type HostingPreferences, type Venue, type VenueImage } from './venues.ts';

/** listings/{venueId}, as the claimSpace and updateListing functions write it. */
export type Listing = {
  venueId: string;
  ownerId: string;
  name: string;
  displayType: string;
  neighborhood: string;
  purposeSummary: string;
  description: string;
  address: string;
  capacity: string;
  phone: string;
  email: string;
  website: string;
  amenities: string[];
  eventUses: string[];
  photos: VenueImage[];
  /** Whether the bundled reference photo may be part of the gallery. */
  referenceAvailable: boolean;
  /** 'host' for a venue its owner added themselves; 'claim' for a claimed one. */
  origin: 'host' | 'claim';
  /** Only on venues a host added; null on claimed ones. */
  hosting: HostingPreferences | null;
  claimedAt: Date | null;
  updatedAt: Date | null;
};

export const TEXT_LIMITS = {
  name: 120,
  displayType: 80,
  neighborhood: 80,
  purposeSummary: 280,
  description: 4000,
  address: 200,
  capacity: 120,
  phone: 40,
  email: 254,
  website: 500,
} as const;

export type TextField = keyof typeof TEXT_LIMITS;
export const LIST_LIMITS = {
  amenities: { maxItems: 30, maxLength: 60 },
  eventUses: { maxItems: 20, maxLength: 60 },
} as const;
export type ListField = keyof typeof LIST_LIMITS;

export const MAX_PHOTOS = 20;

/** What the edit form holds: every text field, and lists as typed text. */
export type ListingDraft = Record<TextField, string> & Record<ListField, string>;

function text(value: unknown): string {
  return typeof value === 'string' ? value : '';
}

function list(value: unknown): string[] {
  return Array.isArray(value)
    ? value.filter((item): item is string => typeof item === 'string')
    : [];
}

function photos(value: unknown): VenueImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): VenueImage[] => {
    if (entry?.kind === 'reference') return [{ kind: 'reference' }];
    if (
      entry?.kind === 'upload' &&
      typeof entry.url === 'string' &&
      typeof entry.path === 'string'
    ) {
      return [{ kind: 'upload', url: entry.url, path: entry.path }];
    }
    return [];
  });
}

function hosting(value: unknown): HostingPreferences | null {
  if (!value || typeof value !== 'object') return null;
  const data = value as Record<string, unknown>;
  return {
    food: list(data.food),
    drinks: list(data.drinks),
    arrangement: text(data.arrangement),
    pricing: list(data.pricing),
    notes: text(data.notes),
  };
}

function date(value: unknown): Date | null {
  if (value instanceof Date) return value;
  if (
    value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
  ) {
    return value.toDate();
  }
  return null;
}

/** Reads a Firestore document's data defensively: it is public, so trust none of it. */
export function toListing(venueId: string, data: Record<string, unknown>): Listing {
  return {
    venueId,
    ownerId: text(data.ownerId),
    name: text(data.name),
    displayType: text(data.displayType),
    neighborhood: text(data.neighborhood),
    purposeSummary: text(data.purposeSummary),
    description: text(data.description),
    address: text(data.address),
    capacity: text(data.capacity),
    phone: text(data.phone),
    email: text(data.email),
    website: text(data.website),
    amenities: list(data.amenities),
    eventUses: list(data.eventUses),
    photos: photos(data.photos),
    referenceAvailable: data.referenceAvailable === true,
    origin: data.origin === 'host' ? 'host' : 'claim',
    hosting: hosting(data.hosting),
    claimedAt: date(data.claimedAt),
    updatedAt: date(data.updatedAt),
  };
}

/**
 * The venue as organisers see it once claimed: the owner's words over the
 * research data. A field the owner has left empty falls back to nothing
 * rather than to the old research value — clearing it was their choice.
 * Only the name falls back, because a listing must have one.
 */
export function applyListing(venue: Venue, listing: Listing): Venue {
  const capacity = listing.capacity || null;
  return {
    ...venue,
    name: listing.name || venue.name,
    neighborhood: listing.neighborhood,
    display_type: listing.displayType,
    type: listing.displayType || venue.type,
    purpose_summary: listing.purposeSummary,
    detail: listing.description,
    address: listing.address,
    capacity,
    capacity_on_card: capacity,
    capacity_attribution: capacity ? 'As listed by the venue.' : null,
    advertised_event_uses: listing.eventUses,
    phone: listing.phone || null,
    contact: listing.email || null,
    website: listing.website,
    // The owner's website is their enquiry page now.
    contact_url: null,
    claim_status: 'claimed',
    gallery: listing.photos,
    amenities: listing.amenities,
    owner_id: listing.ownerId,
    ...(listing.hosting ? { hosting: listing.hosting } : {}),
  };
}

/**
 * Every venue, with claimed ones replaced by their owners' listings, and the
 * venues hosts added themselves. Only a published listing exists to be
 * merged — a host's drafts live elsewhere and are private — and only one a
 * host added becomes a new venue, so a stray listing for a venue the team
 * archived never brings it back.
 */
export function mergeListings(venues: readonly Venue[], listings: readonly Listing[]): Venue[] {
  const byId = new Map(listings.map((listing) => [listing.venueId, listing]));
  const known = new Set(venues.map((venue) => venue.id));
  return sortVenues([
    ...venues.map((venue) => {
      const listing = byId.get(venue.id);
      return listing && listing.ownerId ? applyListing(venue, listing) : venue;
    }),
    ...listings
      .filter((listing) => listing.origin === 'host' && listing.ownerId && listing.name)
      .filter((listing) => !known.has(listing.venueId))
      .map((listing) => applyListing(blankVenue(listing.venueId), listing)),
  ]);
}

/**
 * The photo to lead with: the gallery's first, or the bundled reference
 * photo when the venue has no gallery of its own, or none at all.
 */
export function coverImage(venue: Pick<Venue, 'gallery'>): VenueImage | null {
  if (venue.gallery === undefined) return { kind: 'reference' };
  return venue.gallery[0] ?? null;
}

// ——— Editing ————————————————————————————————————————————————

/** Lists are edited as one item per line. */
export function listToText(items: readonly string[]): string {
  return items.join('\n');
}

export function textToList(value: string): string[] {
  const seen = new Set<string>();
  const items: string[] = [];
  for (const raw of value.split(/[\n,]/)) {
    const item = raw.replace(/\s+/g, ' ').trim();
    const key = item.toLowerCase();
    if (!item || seen.has(key)) continue;
    seen.add(key);
    items.push(item);
  }
  return items;
}

export function draftFromListing(listing: Listing): ListingDraft {
  return {
    name: listing.name,
    displayType: listing.displayType,
    neighborhood: listing.neighborhood,
    purposeSummary: listing.purposeSummary,
    description: listing.description,
    address: listing.address,
    capacity: listing.capacity,
    phone: listing.phone,
    email: listing.email,
    website: listing.website,
    amenities: listToText(listing.amenities),
    eventUses: listToText(listing.eventUses),
  };
}

export type DraftChanges = Partial<Record<TextField, string> & Record<ListField, string[]>>;

/** Only what differs from the saved listing, so a save says what changed. */
export function changesFrom(listing: Listing, draft: ListingDraft): DraftChanges {
  const changes: DraftChanges = {};
  for (const field of Object.keys(TEXT_LIMITS) as TextField[]) {
    const next = draft[field].trim();
    if (next !== listing[field]) changes[field] = next;
  }
  for (const field of Object.keys(LIST_LIMITS) as ListField[]) {
    const next = textToList(draft[field]);
    if (JSON.stringify(next) !== JSON.stringify(listing[field])) changes[field] = next;
  }
  return changes;
}

/** Problems the server would refuse, found before asking it. */
export function draftErrors(draft: ListingDraft): Partial<Record<TextField | ListField, string>> {
  const errors: Partial<Record<TextField | ListField, string>> = {};
  if (!draft.name.trim()) errors.name = 'Your space needs a name.';
  for (const field of Object.keys(TEXT_LIMITS) as TextField[]) {
    if (draft[field].trim().length > TEXT_LIMITS[field]) {
      errors[field] = `Keep it under ${TEXT_LIMITS[field]} characters.`;
    }
  }
  const email = draft.email.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.email = 'Enter a valid email address, or leave it blank.';
  }
  const website = draft.website.trim();
  if (website && !/^https?:\/\/[^\s/$.?#].[^\s]*$/i.test(website)) {
    errors.website = 'Enter a full web address starting with https://, or leave it blank.';
  }
  const phone = draft.phone.trim();
  if (phone && !/^[+()\d\s.-]{7,40}$/.test(phone)) {
    errors.phone = 'Enter a phone number using digits, spaces, dashes or brackets.';
  }
  for (const field of Object.keys(LIST_LIMITS) as ListField[]) {
    const { maxItems, maxLength } = LIST_LIMITS[field];
    const items = textToList(draft[field]);
    if (items.length > maxItems) errors[field] = `Add up to ${maxItems}.`;
    else if (items.some((item) => item.length > maxLength)) {
      errors[field] = `Keep each one under ${maxLength} characters.`;
    }
  }
  return errors;
}

// ——— Photos ————————————————————————————————————————————————

/** The photo at `index` becomes the cover; the rest keep their order. */
export function makeCover<T>(photos: readonly T[], index: number): T[] {
  if (index <= 0 || index >= photos.length) return [...photos];
  return [photos[index], ...photos.slice(0, index), ...photos.slice(index + 1)];
}

/** Swaps a photo with its neighbour; out of range is a no-op. */
export function movePhoto<T>(photos: readonly T[], index: number, by: -1 | 1): T[] {
  const target = index + by;
  if (index < 0 || index >= photos.length || target < 0 || target >= photos.length) {
    return [...photos];
  }
  const next = [...photos];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

export function removePhoto<T>(photos: readonly T[], index: number): T[] {
  return photos.filter((_, i) => i !== index);
}

export function replacePhoto<T>(photos: readonly T[], index: number, photo: T): T[] {
  return photos.map((existing, i) => (i === index ? photo : existing));
}

/** Room left for new photos. */
export function photoSlots(photos: readonly unknown[]): number {
  return Math.max(0, MAX_PHOTOS - photos.length);
}
