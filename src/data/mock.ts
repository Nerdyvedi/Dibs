/**
 * Placeholder content so the UI can be built and reviewed before Firestore is
 * populated. `SPACES` doubles as the seed for the `spaces` collection — see
 * scripts/seed-firestore.ts — so the app and the database stay in step.
 *
 * The businesses here are invented. Real Philadelphia listings replace them
 * once the listing research is done.
 */

import type {
  EventKind,
  EventStage,
  EventStatus,
  VendorKind,
  Exclusivity,
  FeeModel,
  Profile,
  Space,
  SpaceAddress,
  SpaceCategory,
} from '@/types';

/**
 * A listing before it reaches Firestore. `ownerId` is assigned at seed time
 * from the account running the seed, so it isn't part of the source content.
 */
export type SeedSpace = Omit<
  Space,
  'ownerId' | 'photos' | 'bookedDates' | 'categories' | 'ownerConfirmedAt'
> & {
  /** Defaults to `[category]` when read back. Seeds never carry an owner
   *  confirmation: nobody who runs these places has vouched for them. */
  categories?: Space['categories'];
  /** Written to the space's private subcollection, not onto the listing. */
  address: SpaceAddress;
};

export const EVENT_KIND_LABELS: Record<EventKind, string> = {
  party: 'Party',
  meeting: 'Meeting',
  workshop: 'Workshop',
  other: 'Something else',
};

export const EVENT_KIND_EMOJI: Record<EventKind, string> = {
  party: '🥂',
  meeting: '🗂️',
  workshop: '🎨',
  other: '✨',
};

/** What each kind tends to need, so the question does some work. */
export const EVENT_KIND_BLURBS: Record<EventKind, string> = {
  party: 'Birthdays, launches, socials — somewhere that can be loud.',
  meeting: 'Club meetings and talks — somewhere people can hear each other.',
  workshop: 'Making things, hands on — tables, and mess you can clean up.',
  other: 'Tell us what you have in mind.',
};

export const VENDOR_LABELS: Record<VendorKind, string> = {
  catering: 'Food & drink',
  photography: 'Photographer',
  music: 'Music or DJ',
  av: 'Sound & AV',
  furniture: 'Tables & chairs',
  other: 'Something else',
};

export const VENDOR_EMOJI: Record<VendorKind, string> = {
  catering: '🍕',
  photography: '📷',
  music: '🎧',
  av: '🎚️',
  furniture: '🪑',
  other: '✨',
};

/** Said as things that have happened, so a tick means a thing was done. */
export const EVENT_STAGE_LABELS: Record<EventStage, string> = {
  posted: 'Event posted',
  shortlisted: 'Shortlisted hosts',
  contacted: 'Reached out to hosts',
  venueFixed: 'Venue fixed',
  vendorFound: 'Vendor found',
  vendorBooked: 'Vendor booked',
  ready: 'Your event is ready',
};

/** Said from the reader's side: what this event is still missing. */
export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  confirmed: 'Confirmed',
  needsHost: 'Looking for a host',
  needsHostAndVendors: 'Looking for a host and vendors',
};

export const EVENT_STATUS_TINTS: Record<EventStatus, string> = {
  confirmed: '#D9EBD3',
  needsHost: '#FBE9A8',
  needsHostAndVendors: '#FBE3CE',
};

/**
 * One list, used everywhere a category is offered.
 *
 * It was three hardcoded copies in three screens, which is how a list grows
 * in two places and not the third.
 */
export const CATEGORIES: SpaceCategory[] = [
  'restaurant',
  'bar',
  'cafe',
  'hall',
  'rooftop',
  'openSpace',
  'backyard',
  'gallery',
  'studio',
  'warehouse',
  'shop',
  'lobby',
];

export const CATEGORY_LABELS: Record<SpaceCategory, string> = {
  cafe: 'Café',
  restaurant: 'Restaurant',
  bar: 'Bar or pub',
  gallery: 'Gallery',
  shop: 'Shop',
  studio: 'Studio',
  hall: 'Hall or function room',
  rooftop: 'Rooftop',
  warehouse: 'Warehouse or loft',
  lobby: 'Lobby',
  backyard: 'Backyard',
  openSpace: 'Park or open space',
};

/**
 * Tight labels for cards, where "Hall or function room" would wrap. The long
 * ones stay for forms, where the "or" helps people recognise their place.
 */
export const CATEGORY_SHORT_LABELS: Record<SpaceCategory, string> = {
  cafe: 'Café',
  restaurant: 'Restaurant',
  bar: 'Bar',
  gallery: 'Gallery',
  shop: 'Shop',
  studio: 'Studio',
  hall: 'Function room',
  rooftop: 'Rooftop',
  warehouse: 'Loft',
  lobby: 'Lobby',
  backyard: 'Backyard',
  openSpace: 'Open space',
};

/**
 * The venue answer to Airbnb's "entire place / a room / a shared room".
 *
 * Phrased from the organizer's side — what they get — because that is the
 * question being answered, even though a host is the one picking.
 */
export const EXCLUSIVITY_LABELS: Record<Exclusivity, string> = {
  whole: 'The whole place',
  room: 'A room of its own',
  corner: 'Part of the room',
};

export const EXCLUSIVITY_BLURBS: Record<Exclusivity, string> = {
  whole: 'Yours for the evening. Either you close to the public, or there is no public — a studio, a backyard, a living room.',
  room: 'A back room, a basement, an upstairs. Your own four walls while the rest of the place carries on.',
  corner: 'A corner or a section, with your regulars still in. Good for a craft night, hard for anything that needs quiet.',
};

export const EXCLUSIVITY_EMOJI: Record<Exclusivity, string> = {
  whole: '🔑',
  room: '🚪',
  corner: '🪑',
};

export const CATEGORY_EMOJI: Record<SpaceCategory, string> = {
  cafe: '☕️',
  restaurant: '🍽️',
  bar: '🍻',
  gallery: '🎨',
  shop: '🛍️',
  studio: '🌿',
  hall: '🎪',
  rooftop: '🌆',
  warehouse: '🏭',
  lobby: '🏛️',
  backyard: '🌳',
  openSpace: '🏞️',
};

export const FEE_LABELS: Record<FeeModel, string> = {
  free: 'Free',
  revShare: 'Rev share',
  flat: 'Flat fee',
};

export const FEE_EMOJI: Record<FeeModel, string> = {
  free: '💚',
  revShare: '💛',
  flat: '💙',
};

export function feeLabel(fee: { model: FeeModel; amount?: number }): string {
  if (fee.model === 'flat' && fee.amount != null) return `$${fee.amount}`;
  if (fee.model === 'revShare' && fee.amount != null) return `${fee.amount}% rev share`;
  return FEE_LABELS[fee.model];
}

export const SPACES: SeedSpace[] = [
  {
    id: 'rowhouse-roasters',
    name: 'Rowhouse Roasters',
    emoji: '☕️',
    category: 'cafe',
    exclusivity: 'corner',
    neighbourhood: 'Cedar Park',
    city: 'Philadelphia',
    capacity: 28,
    fee: { model: 'free' },
    availability: { days: ['fri','sat','sun'], slots: ['evening'] },
    address: { line1: '4823 Baltimore Ave', notes: 'Corner entrance, ring the bell after close.' },
    description:
      'Corner café in a converted rowhouse with exposed brick, big front windows and a reading nook in the back. The owner hosts regularly and wants more neighbourhood faces through the door.',
    greatFor: ['☕️ Coffee chats', '📚 Book clubs', '🎤 Open mics'],
    owner: {
      id: 'sofia-r',
      name: 'Sofia Reyes',
      avatarEmoji: '👩',
      title: 'Owner, Rowhouse Roasters',
      joined: 'Joined 2024',
      vibes: ['Community-focused', 'Flexible', 'Eco-friendly'],
    },
  },
  {
    id: 'kiln-and-co',
    name: 'Kiln & Co.',
    emoji: '🏺',
    category: 'studio',
    exclusivity: 'whole',
    neighbourhood: 'Fishtown',
    city: 'Philadelphia',
    capacity: 16,
    fee: { model: 'flat', amount: 50 },
    availability: { days: ['mon','tue','wed','thu','fri'], slots: ['evening'] },
    address: { line1: '1512 Frankford Ave', notes: 'Studio is up one flight; buzzer marked Kiln.' },
    description:
      'Ceramics studio with wheels, long work tables and a wash station. Best for hands-on evenings where everyone leaves with something they made.',
    greatFor: ['🏺 Craft nights', '✍️ Workshops', '🎂 Birthdays'],
    owner: {
      id: 'marcus-w',
      name: 'Marcus Webb',
      avatarEmoji: '🧑‍🎨',
      title: 'Owner, Kiln & Co.',
      joined: 'Joined 2023',
      vibes: ['Hands-on', 'Materials included', 'Messy welcome'],
    },
  },
  {
    id: 'marginalia-books',
    name: 'Marginalia Books',
    emoji: '📚',
    category: 'shop',
    exclusivity: 'corner',
    neighbourhood: 'Queen Village',
    city: 'Philadelphia',
    capacity: 24,
    fee: { model: 'free' },
    availability: { days: ['thu','fri','sat'], slots: ['evening'] },
    address: { line1: '760 S 4th St', notes: 'Stage is through the back room.' },
    description:
      'Independent bookshop with a small stage at the back and a mic that works. Runs readings and launches most weeks and has room for one more.',
    greatFor: ['📚 Book clubs', '🎤 Readings', '💐 Workshops'],
    owner: {
      id: 'nadia-o',
      name: 'Nadia Osei',
      avatarEmoji: '📚',
      title: 'Owner, Marginalia Books',
      joined: 'Joined 2023',
      vibes: ['Bookish', 'Cozy', 'Mic available'],
    },
  },
  {
    id: 'green-line-gallery',
    name: 'Green Line Gallery',
    emoji: '🎨',
    category: 'gallery',
    exclusivity: 'whole',
    neighbourhood: 'Old City',
    city: 'Philadelphia',
    capacity: 30,
    fee: { model: 'revShare', amount: 20 },
    availability: { days: ['mon','tue','wed','thu','fri'], slots: ['evening'] },
    address: { line1: '218 Arch St', notes: 'Loading door on the side street for gear.' },
    description:
      'Whitewashed gallery with movable walls and track lighting. Opens late for First Friday and is happy to host zine launches and small workshops after hours.',
    greatFor: ['🖼️ Openings', '✍️ Workshops', '🎧 Listening parties'],
    owner: {
      id: 'ali-m',
      name: 'Ali Mansour',
      avatarEmoji: '🎨',
      title: 'Owner, Green Line Gallery',
      joined: 'Joined 2023',
      vibes: ['Creative', 'Late nights', 'Sound-friendly'],
    },
  },
  {
    id: 'fern-and-fig',
    name: 'Fern & Fig',
    emoji: '🌿',
    category: 'shop',
    exclusivity: 'room',
    neighbourhood: 'Northern Liberties',
    city: 'Philadelphia',
    capacity: 18,
    fee: { model: 'flat', amount: 40 },
    availability: { days: ['sun'], slots: ['afternoon'] },
    address: { line1: '934 N 2nd St', notes: 'Back room is behind the till.' },
    description:
      'Plant shop with a bright back room and one long communal table. Open to anything that gets neighbours talking to each other.',
    greatFor: ['🌱 Plant swaps', '🪴 Repotting nights', '☕️ Coffee chats'],
    owner: {
      id: 'danny-a',
      name: 'Danny Alvarez',
      avatarEmoji: '🌿',
      title: 'Owner, Fern & Fig',
      joined: 'Joined 2025',
      vibes: ['Warm', 'Daytime only', 'Family-friendly'],
    },
  },
  {
    id: 'clover-court',
    name: 'Clover Court',
    emoji: '🏛️',
    category: 'lobby',
    exclusivity: 'room',
    neighbourhood: 'Rittenhouse',
    city: 'Philadelphia',
    capacity: 45,
    fee: { model: 'revShare', amount: 25 },
    availability: { days: ['fri','sat'], slots: ['evening'] },
    address: { line1: '1901 Walnut St', notes: 'Lobby entrance, tell the desk you’re with the event.' },
    description:
      'Ground-floor lobby lounge with low tables, warm lighting and a bar in the corner. Regulars stay late and usually end up joining whatever is happening.',
    greatFor: ['🀄️ Game nights', '🍸 Mocktail socials', '🎧 Listening parties'],
    owner: {
      id: 'wei-l',
      name: 'Wei Lam',
      avatarEmoji: '🛋️',
      title: 'Manager, Clover Court',
      joined: 'Joined 2022',
      vibes: ['Lively', 'Late nights', 'Drinks on site'],
    },
  },
  {
    id: 'passyunk-backyard',
    name: 'Passyunk Backyard',
    emoji: '🌳',
    category: 'backyard',
    exclusivity: 'whole',
    neighbourhood: 'East Passyunk',
    city: 'Philadelphia',
    capacity: 35,
    fee: { model: 'free' },
    availability: { days: ['sat','sun'], slots: ['afternoon','evening'] },
    address: { line1: '1247 S 12th St', notes: 'Backyard is through the side gate.' },
    description:
      'Shaded backyard behind a rowhouse with picnic tables, string lights and a grill. The neighbours are used to the noise and tend to wander over.',
    greatFor: ['🔥 Cookouts', '🎶 Jam sessions', '🌱 Plant swaps'],
    owner: {
      id: 'tom-g',
      name: 'Tom Gagliardi',
      avatarEmoji: '🌳',
      title: 'Host, Passyunk Backyard',
      joined: 'Joined 2025',
      vibes: ['Outdoors', 'Bring your own', 'Summer only'],
    },
  },
  {
    id: 'studio-baltimore',
    name: 'Studio Baltimore',
    emoji: '🪴',
    category: 'studio',
    exclusivity: 'whole',
    neighbourhood: 'Kingsessing',
    city: 'Philadelphia',
    capacity: 20,
    fee: { model: 'flat', amount: 45 },
    availability: { days: ['mon','tue','wed','thu','fri'], slots: ['evening'] },
    address: { line1: '5011 Baltimore Ave', notes: 'Second floor, freight elevator at the rear.' },
    description:
      'Green-walled photo studio on Baltimore Avenue that doubles as a workshop space. Blackout curtains, good speakers and a small kitchen.',
    greatFor: ['📷 Shoots', '🌿 Plant swaps', '🎧 Listening parties'],
    owner: {
      id: 'camille-r',
      name: 'Camille Roy',
      avatarEmoji: '🪴',
      title: 'Owner, Studio Baltimore',
      joined: 'Joined 2025',
      vibes: ['Well-equipped', 'Flexible', 'Late nights'],
    },
  },
];

export function getSeedSpace(id: string): SeedSpace | undefined {
  return SPACES.find((space) => space.id === id);
}

export const PROFILE: Profile = {
  name: 'Jo',
  bio: 'Hosting cozy flower & mahjong nights around Philadelphia 🌸',
  city: 'Philadelphia',
  stats: {
    eventsOrganized: 14,
    totalAttendees: 287,
    spacesUsed: 5,
  },
  upcoming: [
    {
      id: 'ev-flower',
      title: 'Sunday Flower Workshop',
      spaceName: 'Marginalia Books',
      date: 'Jun 21',
    },
    {
      id: 'ev-mahjong',
      title: 'Mahjong & Mocktails',
      spaceName: 'Clover Court',
      date: 'Jun 28',
    },
  ],
};
