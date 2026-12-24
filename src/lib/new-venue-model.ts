/**
 * A host adding a venue of their own: the draft they fill in over five
 * steps, what each step needs before it is complete, and the listing the
 * draft becomes. Pure — no Firebase, no React Native — so `npm test` covers it.
 *
 * The checks that hold are in functions/onboarding.js (listingFromDraft and
 * publishHostListing). The option lists, limits and the listing built here
 * mirror it so the form can say what's missing, and the review step can show
 * the listing as organisers will see it, before publishing; change both
 * together.
 */

import { applyListing, MAX_PHOTOS, toListing } from './listing-model.ts';
import { blankVenue } from './venue-records.ts';
import type { HostingPreferences, Venue, VenueImage } from './venues.ts';

// ——— Options ——————————————————————————————————————————————————

export type Option = { key: string; label: string };

export const VENUE_TYPES: readonly Option[] = [
  { key: 'cafe', label: 'Café' },
  { key: 'restaurant', label: 'Restaurant' },
  { key: 'bar', label: 'Bar or pub' },
  { key: 'event-space', label: 'Event space' },
  { key: 'coworking', label: 'Coworking space' },
  { key: 'studio', label: 'Studio or gallery' },
  { key: 'outdoor', label: 'Outdoor space' },
  { key: 'other', label: 'Other' },
];

/** What a card says for each type; "Other" reads better as "Venue". */
const DISPLAY_TYPES: Record<string, string> = {
  ...Object.fromEntries(VENUE_TYPES.map((type) => [type.key, type.label])),
  other: 'Venue',
};

/** Stored as their labels: they become the listing's event uses as they are. */
export const EVENT_TYPES = [
  'Networking events',
  'Birthday parties',
  'Community meetups',
  'Workshops',
  'Corporate events',
  'Private dining',
  'Social gatherings',
  'Other',
] as const;

/** Stored as their labels: they become the listing's amenities as they are. */
export const AMENITIES = [
  'Wi-Fi',
  'Projector',
  'Sound system',
  'Accessible entrance',
  'Outdoor seating',
  'Private room',
  'Parking',
  'Restrooms',
] as const;

export const FOOD_OPTIONS: readonly Option[] = [
  { key: 'in-house', label: 'Available in-house' },
  { key: 'outside', label: 'Outside catering allowed' },
  { key: 'discuss', label: 'Discuss with organiser' },
];

export const DRINK_OPTIONS: readonly Option[] = [
  { key: 'in-house', label: 'Available in-house' },
  { key: 'outside', label: 'Outside drinks allowed' },
  { key: 'discuss', label: 'Discuss with organiser' },
];

export const ARRANGEMENT_OPTIONS: readonly Option[] = [
  { key: 'private', label: 'Private hire' },
  { key: 'shared', label: 'Shared space' },
  { key: 'both', label: 'Both' },
];

export const PRICING_OPTIONS: readonly Option[] = [
  { key: 'discuss', label: 'Discuss with organiser' },
  { key: 'hourly', label: 'Hourly rate' },
  { key: 'minimum-spend', label: 'Minimum spend' },
  { key: 'fixed-fee', label: 'Fixed fee' },
];

export function labelsOf(options: readonly Option[], keys: readonly string[]): string[] {
  return options.filter((option) => keys.includes(option.key)).map((option) => option.label);
}

// ——— The draft ————————————————————————————————————————————————

/** listing_drafts/{venueId}, less its bookkeeping. Every field as the form holds it. */
export type VenueDraft = {
  name: string;
  venueType: string;
  street: string;
  line2: string;
  city: string;
  state: string;
  zip: string;
  description: string;
  maxCapacity: string;
  seatedCapacity: string;
  eventTypes: string[];
  amenities: string[];
  photos: VenueImage[];
  food: string[];
  drinks: string[];
  arrangement: string;
  pricing: string[];
  notes: string;
  contactEmail: string;
};

export type DraftField = keyof VenueDraft;

export const TEXT_LIMITS = {
  name: 120,
  street: 120,
  line2: 80,
  city: 60,
  state: 40,
  description: 4000,
  notes: 1000,
  contactEmail: 254,
} as const;

export const MAX_CAPACITY = 100_000;
/** Below this, organisers get too little to go on. */
export const MIN_DESCRIPTION = 30;
export const RECOMMENDED_PHOTOS = 5;
export { MAX_PHOTOS };

export function emptyDraft(contactEmail = ''): VenueDraft {
  return {
    name: '',
    venueType: '',
    street: '',
    line2: '',
    city: 'Philadelphia',
    state: 'Pennsylvania',
    zip: '',
    description: '',
    maxCapacity: '',
    seatedCapacity: '',
    eventTypes: [],
    amenities: [],
    photos: [],
    food: [],
    drinks: [],
    arrangement: '',
    pricing: [],
    notes: '',
    contactEmail,
  };
}

function str(value: unknown): string {
  return typeof value === 'string' ? value : typeof value === 'number' ? String(value) : '';
}

function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((v): v is string => typeof v === 'string') : [];
}

function images(value: unknown): VenueImage[] {
  if (!Array.isArray(value)) return [];
  return value.flatMap((entry): VenueImage[] =>
    entry?.kind === 'upload' && typeof entry.url === 'string' && typeof entry.path === 'string'
      ? [{ kind: 'upload', url: entry.url, path: entry.path }]
      : [],
  );
}

/** A stored draft, read defensively; anything missing takes its empty value. */
export function toVenueDraft(data: Record<string, unknown>): VenueDraft {
  const empty = emptyDraft();
  return {
    name: str(data.name),
    venueType: str(data.venueType),
    street: str(data.street),
    line2: str(data.line2),
    city: 'city' in data ? str(data.city) : empty.city,
    state: 'state' in data ? str(data.state) : empty.state,
    zip: str(data.zip),
    description: str(data.description),
    maxCapacity: str(data.maxCapacity),
    seatedCapacity: str(data.seatedCapacity),
    eventTypes: strings(data.eventTypes),
    amenities: strings(data.amenities),
    photos: images(data.photos),
    food: strings(data.food),
    drinks: strings(data.drinks),
    arrangement: str(data.arrangement),
    pricing: strings(data.pricing),
    notes: str(data.notes),
    contactEmail: str(data.contactEmail),
  };
}

/** A new venue's id: random, and in a form no bundled venue uses. */
export function newHostVenueId(random: () => number = Math.random): string {
  const alphabet = 'abcdefghijklmnopqrstuvwxyz0123456789';
  let id = '';
  for (let i = 0; i < 12; i += 1) id += alphabet[Math.floor(random() * alphabet.length)];
  return `host-${id}`;
}

export function isHostVenueId(raw: unknown): raw is string {
  return typeof raw === 'string' && /^host-[a-z0-9]{12}$/.test(raw);
}

export function toggle(list: readonly string[], item: string): string[] {
  return list.includes(item) ? list.filter((value) => value !== item) : [...list, item];
}

// ——— Steps ————————————————————————————————————————————————————

export const STEPS = [
  { title: 'Basics', fields: ['name', 'venueType', 'street', 'line2', 'city', 'state', 'zip'] },
  {
    title: 'Details',
    fields: ['description', 'maxCapacity', 'seatedCapacity', 'eventTypes', 'amenities'],
  },
  { title: 'Photos', fields: ['photos'] },
  {
    title: 'Preferences',
    fields: ['food', 'drinks', 'arrangement', 'pricing', 'notes', 'contactEmail'],
  },
  { title: 'Review', fields: [] },
] as const satisfies readonly { title: string; fields: readonly DraftField[] }[];

export const STEP_COUNT = STEPS.length;

/** Which step (0-based) holds a field, so an error can send the host there. */
export function stepOf(field: string): number {
  const index = STEPS.findIndex((step) => (step.fields as readonly string[]).includes(field));
  return index === -1 ? 0 : index;
}

function capacity(raw: string): { value: number | null; empty: boolean } {
  const text = raw.trim();
  if (!text) return { value: null, empty: true };
  if (!/^\d{1,6}$/.test(text)) return { value: null, empty: false };
  const value = Number(text);
  return { value: value >= 1 && value <= MAX_CAPACITY ? value : null, empty: false };
}

export type DraftErrors = Partial<Record<DraftField, string>>;

/** Everything that would stop the draft being published, keyed by field. */
export function draftErrors(draft: VenueDraft): DraftErrors {
  const errors: DraftErrors = {};
  for (const [field, max] of Object.entries(TEXT_LIMITS) as [keyof typeof TEXT_LIMITS, number][]) {
    if (draft[field].trim().length > max) errors[field] = `Keep it under ${max} characters.`;
  }
  if (!draft.name.trim()) errors.name = 'Add your venue’s name.';
  if (!DISPLAY_TYPES[draft.venueType]) errors.venueType = 'Choose the type of venue.';
  const street = draft.street.trim();
  if (!street) errors.street = 'Add the street address.';
  else if (!/\d/.test(street)) {
    errors.street = 'Include the street number, so organisers can find the door.';
  }
  const zip = draft.zip.trim();
  if (!zip) errors.zip = 'Add the ZIP code.';
  else if (!/^\d{5}$/.test(zip)) errors.zip = 'A ZIP code is five digits.';

  const description = draft.description.trim();
  if (!description) errors.description = 'Describe your venue for organisers.';
  else if (description.length < MIN_DESCRIPTION) {
    errors.description = 'Add a little more — a couple of sentences is plenty.';
  }
  const max = capacity(draft.maxCapacity);
  if (max.empty) errors.maxCapacity = 'Add how many guests the venue holds.';
  else if (max.value === null) errors.maxCapacity = 'Enter a number of guests.';
  const seated = capacity(draft.seatedCapacity);
  if (!seated.empty && seated.value === null) errors.seatedCapacity = 'Enter a number of seats.';
  else if (seated.value && max.value && seated.value > max.value) {
    errors.seatedCapacity = 'Seated capacity can’t be more than the maximum.';
  }

  if (draft.photos.length === 0) errors.photos = 'Add at least one photo.';
  else if (draft.photos.length > MAX_PHOTOS) errors.photos = `Keep it to ${MAX_PHOTOS} photos.`;

  const email = draft.contactEmail.trim();
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    errors.contactEmail = 'Enter a valid email address, or leave it blank.';
  }
  return errors;
}

/** The problems on one step (0-based). */
export function stepErrors(draft: VenueDraft, step: number): DraftErrors {
  const fields = (STEPS[step]?.fields ?? []) as readonly DraftField[];
  const all = draftErrors(draft);
  return Object.fromEntries(
    Object.entries(all).filter(([field]) => fields.includes(field as DraftField)),
  ) as DraftErrors;
}

export function isStepComplete(draft: VenueDraft, step: number): boolean {
  return Object.keys(stepErrors(draft, step)).length === 0;
}

// ——— The listing it becomes ———————————————————————————————————

/** Mirrors ZIP_NEIGHBOURHOODS in functions/onboarding.js. */
export const ZIP_NEIGHBOURHOODS: Record<string, string> = {
  '19102': 'Center City',
  '19103': 'Rittenhouse',
  '19104': 'University City',
  '19106': 'Old City',
  '19107': 'Center City',
  '19109': 'Center City',
  '19111': 'Fox Chase',
  '19114': 'Torresdale',
  '19115': 'Bustleton',
  '19116': 'Somerton',
  '19118': 'Chestnut Hill',
  '19119': 'Mount Airy',
  '19120': 'Olney',
  '19121': 'Brewerytown',
  '19122': 'Kensington',
  '19123': 'Northern Liberties',
  '19124': 'Frankford',
  '19125': 'Fishtown',
  '19126': 'East Oak Lane',
  '19127': 'Manayunk',
  '19128': 'Roxborough',
  '19129': 'East Falls',
  '19130': 'Fairmount',
  '19131': 'Wynnefield',
  '19132': 'North Philadelphia',
  '19133': 'Fairhill',
  '19134': 'Port Richmond',
  '19135': 'Tacony',
  '19136': 'Holmesburg',
  '19137': 'Bridesburg',
  '19138': 'Germantown',
  '19139': 'West Philly',
  '19140': 'Hunting Park',
  '19141': 'Logan',
  '19142': 'Southwest Philly',
  '19143': 'Cedar Park',
  '19144': 'Germantown',
  '19145': 'South Philly',
  '19146': 'Graduate Hospital',
  '19147': 'Queen Village',
  '19148': 'South Philly',
  '19149': 'Mayfair',
  '19150': 'Cedarbrook',
  '19151': 'Overbrook',
  '19152': 'Rhawnhurst',
  '19153': 'Eastwick',
  '19154': 'Northeast Philly',
};

function tidy(value: string): string {
  return value
    .replace(/\r\n?/g, '\n')
    .split('\n')
    .map((line) => line.replace(/[\t ]+/g, ' ').trim())
    .join('\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/** The first sentence or so of the description, for the line under a card. */
export function summarise(description: string): string {
  const flat = description.replace(/\s+/g, ' ').trim();
  const sentence = /^(.{20,}?[.!?])(\s|$)/.exec(flat)?.[1] ?? flat;
  return sentence.length <= 160 ? sentence : `${sentence.slice(0, 157).trimEnd()}…`;
}

export function capacityText(max: number | null, seated: number | null): string {
  if (!max) return '';
  return seated ? `Up to ${max} guests · ${seated} seated` : `Up to ${max} guests`;
}

export function addressLine(draft: VenueDraft): string {
  const city = tidy(draft.city) || 'Philadelphia';
  const state = tidy(draft.state) || 'Pennsylvania';
  const stateLabel = state.toLowerCase() === 'pennsylvania' ? 'PA' : state;
  return [tidy(draft.street), tidy(draft.line2), city, `${stateLabel} ${draft.zip.trim()}`.trim()]
    .filter(Boolean)
    .join(', ');
}

export function neighbourhoodOf(draft: VenueDraft): string {
  const city = tidy(draft.city) || 'Philadelphia';
  return (city.toLowerCase() === 'philadelphia' && ZIP_NEIGHBOURHOODS[draft.zip.trim()]) || city;
}

export function hostingFrom(draft: VenueDraft): HostingPreferences {
  return {
    food: FOOD_OPTIONS.map((o) => o.key).filter((key) => draft.food.includes(key)),
    drinks: DRINK_OPTIONS.map((o) => o.key).filter((key) => draft.drinks.includes(key)),
    arrangement: ARRANGEMENT_OPTIONS.some((o) => o.key === draft.arrangement)
      ? draft.arrangement
      : '',
    pricing: PRICING_OPTIONS.map((o) => o.key).filter((key) => draft.pricing.includes(key)),
    notes: tidy(draft.notes),
  };
}

/**
 * The venue as organisers will see it once published, for the review step:
 * the same listing the server will write, laid over a blank venue the same
 * way Explore does it. Missing details show as missing rather than invented.
 */
export function previewVenue(
  venueId: string,
  ownerId: string,
  draft: VenueDraft,
  accountEmail = '',
): Venue {
  const max = capacity(draft.maxCapacity).value;
  const seated = capacity(draft.seatedCapacity).value;
  const description = tidy(draft.description);
  const listing = toListing(venueId, {
    ownerId,
    origin: 'host',
    name: tidy(draft.name) || 'Your venue',
    displayType: DISPLAY_TYPES[draft.venueType] ?? '',
    neighborhood: neighbourhoodOf(draft),
    purposeSummary: summarise(description),
    description,
    address: addressLine(draft),
    capacity: capacityText(max, seated),
    phone: '',
    email: draft.contactEmail.trim() || accountEmail,
    website: '',
    amenities: AMENITIES.filter((item) => draft.amenities.includes(item)),
    eventUses: EVENT_TYPES.filter((item) => draft.eventTypes.includes(item)),
    photos: draft.photos,
    hosting: hostingFrom(draft),
  });
  return applyListing(blankVenue(venueId), listing);
}

/** Labelled lines for the venue page: only what the host said. */
export function hostingLines(hosting: HostingPreferences): { label: string; value: string }[] {
  const lines = [
    { label: 'Food', value: labelsOf(FOOD_OPTIONS, hosting.food).join(', ') },
    { label: 'Drinks', value: labelsOf(DRINK_OPTIONS, hosting.drinks).join(', ') },
    {
      label: 'Space',
      value: labelsOf(ARRANGEMENT_OPTIONS, hosting.arrangement ? [hosting.arrangement] : []).join(
        ', ',
      ),
    },
    { label: 'Pricing', value: labelsOf(PRICING_OPTIONS, hosting.pricing).join(', ') },
  ];
  return lines.filter((line) => line.value);
}
