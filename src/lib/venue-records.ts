/**
 * The Dibs team's venue records (venues/{venueId}, written only by the admin
 * portal's function) and how they are laid over the bundled catalogue.
 *
 * A record is either a venue the team created, or the team's corrections to a
 * bundled listing. It holds only the fields it changes, so a bundled venue
 * that was only archived keeps every word of its research data. Owners'
 * listings are laid over the result afterwards (mergeListings), so once a
 * venue is claimed what organisers read is the owner's.
 *
 * Pure — no Firebase, no React Native — so `npm test` covers it.
 */

import { sortVenues, type Venue, type VenueImage } from './venues.ts';

export type VenueRecordFields = {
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
};

export type VenueRecord = {
  id: string;
  origin: 'admin' | 'catalogue';
  archived: boolean;
  fields: Partial<VenueRecordFields>;
  /** Null when the record leaves the gallery as it was. */
  photos: VenueImage[] | null;
};

const TEXT_KEYS = [
  'name',
  'displayType',
  'neighborhood',
  'purposeSummary',
  'description',
  'address',
  'capacity',
  'phone',
  'email',
  'website',
] as const;
const LIST_KEYS = ['amenities', 'eventUses'] as const;

function photos(value: unknown): VenueImage[] | null {
  if (!Array.isArray(value)) return null;
  return value.flatMap((entry): VenueImage[] => {
    if (entry?.kind === 'reference') return [{ kind: 'reference' }];
    if (entry?.kind === 'upload' && typeof entry.url === 'string' && typeof entry.path === 'string') {
      return [{ kind: 'upload', url: entry.url, path: entry.path }];
    }
    return [];
  });
}

/** A document's data, read defensively: it is public, so trust none of it. */
export function toVenueRecord(id: string, data: Record<string, unknown>): VenueRecord {
  const fields: Partial<VenueRecordFields> = {};
  for (const key of TEXT_KEYS) {
    if (typeof data[key] === 'string') fields[key] = data[key] as string;
  }
  for (const key of LIST_KEYS) {
    const value = data[key];
    if (Array.isArray(value)) fields[key] = value.filter((v): v is string => typeof v === 'string');
  }
  return {
    id,
    origin: data.origin === 'admin' ? 'admin' : 'catalogue',
    archived: data.archived === true,
    fields,
    photos: photos(data.photos),
  };
}

/** What a venue the team created starts from before its record is laid over it. */
export function blankVenue(id: string): Venue {
  return {
    id,
    name: '',
    neighborhood: '',
    type: '',
    display_type: '',
    address: '',
    website: '',
    phone: null,
    contact: null,
    contact_url: null,
    detail: '',
    capacity: null,
    capacity_on_card: null,
    capacity_attribution: null,
    event_hire: '',
    purpose_summary: '',
    advertised_event_uses: [],
    purpose_source_note: '',
    source: '',
    sources: [],
    photo: '',
    photo_asset: '',
    photo_source: null,
    photo_credit: null,
    photo_permission: '',
    image_match_status: '',
    claim_status: 'unclaimed',
    publication_status: '',
    checked_on: '',
    audit_notes: '',
    // No bundled photograph to fall back on.
    gallery: [],
  };
}

/** One venue with the team's record laid over it, field by field. */
export function applyVenueRecord(base: Venue | undefined, record: VenueRecord): Venue {
  const venue = base ?? blankVenue(record.id);
  const f = record.fields;
  const next: Venue = { ...venue, archived: record.archived, origin: record.origin };
  if (f.name !== undefined) next.name = f.name || venue.name;
  if (f.displayType !== undefined) {
    next.display_type = f.displayType;
    next.type = f.displayType || venue.type;
  }
  if (f.neighborhood !== undefined) next.neighborhood = f.neighborhood;
  if (f.purposeSummary !== undefined) next.purpose_summary = f.purposeSummary;
  if (f.description !== undefined) next.detail = f.description;
  if (f.address !== undefined) next.address = f.address;
  if (f.capacity !== undefined && f.capacity !== (venue.capacity ?? '')) {
    next.capacity = f.capacity || null;
    next.capacity_on_card = f.capacity || null;
    next.capacity_attribution = f.capacity ? 'As listed by Dibs.' : null;
  }
  if (f.phone !== undefined) next.phone = f.phone || null;
  if (f.email !== undefined) next.contact = f.email || null;
  if (f.website !== undefined) {
    next.website = f.website;
    if (venue.contact_url === venue.website) next.contact_url = f.website || null;
  }
  if (f.eventUses !== undefined) next.advertised_event_uses = f.eventUses;
  if (f.amenities !== undefined) next.amenities = f.amenities;
  if (record.photos) next.gallery = record.photos;
  return next;
}

/**
 * The catalogue as the team keeps it: bundled venues with their records laid
 * over them, and the venues the team created. Archived venues are left out
 * unless asked for — the admin portal asks; the public site never does.
 */
export function mergeCatalogue(
  venues: readonly Venue[],
  records: readonly VenueRecord[],
  { includeArchived = false }: { includeArchived?: boolean } = {},
): Venue[] {
  const byId = new Map(records.map((record) => [record.id, record]));
  const bundledIds = new Set(venues.map((venue) => venue.id));
  const merged = [
    ...venues.map((venue) => {
      const record = byId.get(venue.id);
      return record ? applyVenueRecord(venue, record) : venue;
    }),
    // Only a venue the team created becomes a new listing; a stray record
    // for an id that is not in the catalogue never invents one.
    ...records
      .filter((record) => record.origin === 'admin' && !bundledIds.has(record.id))
      .filter((record) => Boolean(record.fields.name))
      .map((record) => applyVenueRecord(undefined, record)),
  ];
  return sortVenues(includeArchived ? merged : merged.filter((venue) => !venue.archived));
}
