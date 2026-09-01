/**
 * Placeholder content so the UI can be built and reviewed before Firestore is
 * populated. `SPACES` doubles as the seed for the `spaces` collection — see
 * scripts/seed-firestore.ts — so the app and the database stay in step.
 *
 * The businesses here are invented. Real Philadelphia listings replace them
 * once the listing research is done.
 */

import type { FeeModel, Profile, Space, SpaceCategory, Thread } from '@/types';

export const CATEGORY_LABELS: Record<SpaceCategory, string> = {
  cafe: 'Café',
  gallery: 'Gallery',
  shop: 'Shop',
  studio: 'Studio',
  lobby: 'Lobby',
  backyard: 'Backyard',
};

export const CATEGORY_EMOJI: Record<SpaceCategory, string> = {
  cafe: '☕️',
  gallery: '🎨',
  shop: '🛍️',
  studio: '🌿',
  lobby: '🏛️',
  backyard: '🌳',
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

export const SPACES: Space[] = [
  {
    id: 'rowhouse-roasters',
    name: 'Rowhouse Roasters',
    emoji: '☕️',
    category: 'cafe',
    neighbourhood: 'Cedar Park',
    city: 'Philadelphia',
    capacity: 28,
    fee: { model: 'free' },
    availability: 'Fri–Sun eves',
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
    neighbourhood: 'Fishtown',
    city: 'Philadelphia',
    capacity: 16,
    fee: { model: 'flat', amount: 50 },
    availability: 'Wkday eves',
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
    neighbourhood: 'Queen Village',
    city: 'Philadelphia',
    capacity: 24,
    fee: { model: 'free' },
    availability: 'Thu–Sat eves',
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
    neighbourhood: 'Old City',
    city: 'Philadelphia',
    capacity: 30,
    fee: { model: 'revShare', amount: 20 },
    availability: 'Wkday eves',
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
    neighbourhood: 'Northern Liberties',
    city: 'Philadelphia',
    capacity: 18,
    fee: { model: 'flat', amount: 40 },
    availability: 'Sun afternoons',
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
    neighbourhood: 'Rittenhouse',
    city: 'Philadelphia',
    capacity: 45,
    fee: { model: 'revShare', amount: 25 },
    availability: 'Fri–Sat eves',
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
    neighbourhood: 'East Passyunk',
    city: 'Philadelphia',
    capacity: 35,
    fee: { model: 'free' },
    availability: 'Summer weekends',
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
    neighbourhood: 'Kingsessing',
    city: 'Philadelphia',
    capacity: 20,
    fee: { model: 'flat', amount: 45 },
    availability: 'Wkday eves',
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

export function getSpace(id: string): Space | undefined {
  return SPACES.find((space) => space.id === id);
}

export const THREADS: Thread[] = [
  {
    id: 'thread-sofia',
    spaceId: 'rowhouse-roasters',
    counterpartName: 'Sofia R.',
    counterpartAvatar: '👩',
    status: 'pending',
    preview: 'Sounds great! What date were you thinking?',
    dateLabel: 'Today · March 8',
    request: {
      id: 'req-book-club',
      title: 'Book Club — Women in Translation',
      description:
        'Monthly book club focused on works by women in translation. We’re 18–22 people, very chill, BYO drinks.',
      headcount: '~20 people',
      date: 'Sat March 22',
      time: '6:30 – 9pm',
      ticketPrice: '$25/ticket',
      status: 'pending',
    },
    messages: [
      {
        id: 'm1',
        body: 'Hi Maya! Love the concept — we’d be happy to host something like that. What date were you thinking?',
        mine: false,
        authorName: 'Sofia R.',
      },
      {
        id: 'm2',
        body: 'Hey Sofia! We’re looking at Saturday 22nd, 6:30–9pm. Would that work for the café?',
        mine: true,
        authorName: 'You',
      },
      {
        id: 'm3',
        body: 'That works perfectly! We close at 6 so we can clear the floor for you. We’d love to do a special menu for the evening too 🎉',
        mine: false,
        authorName: 'Sofia R.',
      },
    ],
  },
  {
    id: 'thread-ali',
    spaceId: 'green-line-gallery',
    counterpartName: 'Ali M.',
    counterpartAvatar: '🎨',
    status: 'new',
    preview: 'We’d love to host a plant swap!',
    dateLabel: 'Today · March 8',
    request: {
      id: 'req-plant-swap',
      title: 'Spring Plant Swap',
      description:
        'Bring a cutting, leave with a cutting. Casual afternoon with music and cheap snacks.',
      headcount: '~25 people',
      date: 'Sun April 6',
      time: '2 – 5pm',
      status: 'new',
    },
    messages: [
      {
        id: 'm1',
        body: 'We’d love to host a plant swap! The gallery is free most Sundays.',
        mine: false,
        authorName: 'Ali M.',
      },
    ],
  },
  {
    id: 'thread-danny',
    spaceId: 'fern-and-fig',
    counterpartName: 'Danny A.',
    counterpartAvatar: '🌿',
    status: 'approved',
    preview: 'Approved! See you Sunday the 20th.',
    dateLabel: 'Yesterday · March 7',
    request: {
      id: 'req-repotting',
      title: 'Repotting Night',
      description: 'Hands-on repotting session, soil and pots provided by the shop.',
      headcount: '~15 people',
      date: 'Sun April 20',
      time: '5 – 7pm',
      ticketPrice: '$15/ticket',
      status: 'approved',
    },
    messages: [
      {
        id: 'm1',
        body: 'This is exactly the kind of thing we want in the back room.',
        mine: false,
        authorName: 'Danny A.',
      },
      { id: 'm2', body: 'Amazing — should we bring our own soil?', mine: true, authorName: 'You' },
      {
        id: 'm3',
        body: 'Approved! See you Sunday the 20th. We’ll cover the soil.',
        mine: false,
        authorName: 'Danny A.',
      },
    ],
  },
  {
    id: 'thread-marcus',
    spaceId: 'kiln-and-co',
    counterpartName: 'Marcus W.',
    counterpartAvatar: '🧑‍🎨',
    status: 'new',
    preview: 'Hi there, tell me more about your craft night…',
    dateLabel: 'Yesterday · March 7',
    request: {
      id: 'req-craft-night',
      title: 'Pottery 101 Craft Night',
      description: 'Beginner-friendly wheel night, clay sold at cost.',
      headcount: '~12 people',
      date: 'Fri April 11',
      time: '7 – 9:30pm',
      ticketPrice: '$30/ticket',
      status: 'new',
    },
    messages: [
      {
        id: 'm1',
        body: 'Hi there, tell me more about your craft night — how many wheels would you need?',
        mine: false,
        authorName: 'Marcus W.',
      },
    ],
  },
];

export function getThread(id: string): Thread | undefined {
  return THREADS.find((thread) => thread.id === id);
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
  favouriteSpaceIds: ['marginalia-books', 'studio-baltimore'],
};
