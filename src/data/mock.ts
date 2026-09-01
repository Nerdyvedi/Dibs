/**
 * Placeholder content so the UI can be built and reviewed before Firestore
 * exists. Every export here is replaced by a query in step 3.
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
    id: 'la-petite-tasse',
    name: 'La Petite Tasse',
    emoji: '☕️',
    category: 'cafe',
    neighbourhood: 'Le Plateau',
    city: 'Montréal',
    capacity: 30,
    fee: { model: 'free' },
    availability: 'Fri–Sun eves',
    description:
      'Charming corner café with exposed brick walls, big windows and a cozy reading nook. Owner loves hosting intimate gatherings and wants to bring new faces into the neighbourhood community.',
    greatFor: ['☕️ Coffee chats', '📚 Book clubs', '🌿 Plant swaps'],
    owner: {
      id: 'sophie-t',
      name: 'Sophie Tremblay',
      avatarEmoji: '👩',
      title: 'Owner, La Petite Tasse',
      joined: 'Joined 2024',
      vibes: ['Community-focused', 'Flexible', 'Eco-friendly'],
    },
  },
  {
    id: 'studio-miro',
    name: 'Studio Miro',
    emoji: '🎨',
    category: 'gallery',
    neighbourhood: 'Mile End',
    city: 'Montréal',
    capacity: 25,
    fee: { model: 'revShare', amount: 20 },
    availability: 'Wkday eves',
    description:
      'Whitewashed gallery with movable walls and gallery lighting. Regularly hosts openings, zine launches and small workshops after hours.',
    greatFor: ['🖼️ Openings', '✍️ Workshops', '🎧 Listening parties'],
    owner: {
      id: 'ali-m',
      name: 'Ali Mansour',
      avatarEmoji: '🧑‍🎨',
      title: 'Owner, Studio Miro',
      joined: 'Joined 2023',
      vibes: ['Creative', 'Late nights', 'Sound-friendly'],
    },
  },
  {
    id: 'foliar-co',
    name: 'Foliar & Co.',
    emoji: '🌿',
    category: 'shop',
    neighbourhood: 'Griffintown',
    city: 'Montréal',
    capacity: 18,
    fee: { model: 'flat', amount: 60 },
    availability: 'Sun afternoons',
    description:
      'Plant shop with a bright back room and a long communal table. Happy to host anything that gets people talking to their neighbours.',
    greatFor: ['🌱 Plant swaps', '🪴 Repotting nights', '☕️ Coffee chats'],
    owner: {
      id: 'jean-luc-b',
      name: 'Jean-Luc Bérubé',
      avatarEmoji: '🌿',
      title: 'Owner, Foliar & Co.',
      joined: 'Joined 2025',
      vibes: ['Warm', 'Daytime only', 'Family-friendly'],
    },
  },
  {
    id: 'loom-atelier',
    name: 'Loom Atelier',
    emoji: '🧵',
    category: 'studio',
    neighbourhood: 'Saint-Henri',
    city: 'Montréal',
    capacity: 14,
    fee: { model: 'revShare', amount: 15 },
    availability: 'Weekends',
    description:
      'Textile studio with looms, big work tables and a kettle that never turns off. Best for hands-on sessions where people make something together.',
    greatFor: ['🧶 Craft nights', '✍️ Workshops', '📷 Shoots'],
    owner: {
      id: 'marie-eve-d',
      name: 'Marie-Ève Dubois',
      avatarEmoji: '🧵',
      title: 'Owner, Loom Atelier',
      joined: 'Joined 2024',
      vibes: ['Hands-on', 'Quiet', 'Materials included'],
    },
  },
  {
    id: 'the-paper-crane',
    name: 'The Paper Crane',
    emoji: '📚',
    category: 'shop',
    neighbourhood: 'Outremont',
    city: 'Montréal',
    capacity: 22,
    fee: { model: 'free' },
    availability: 'Thu–Sat eves',
    description:
      'Independent bookshop with a small stage at the back. Hosts readings, launches and the occasional flower workshop.',
    greatFor: ['📚 Book clubs', '🎤 Readings', '💐 Workshops'],
    owner: {
      id: 'noor-h',
      name: 'Noor Haddad',
      avatarEmoji: '📚',
      title: 'Owner, The Paper Crane',
      joined: 'Joined 2023',
      vibes: ['Bookish', 'Cozy', 'Mic available'],
    },
  },
  {
    id: 'studio-verde',
    name: 'Studio Verde',
    emoji: '🪴',
    category: 'studio',
    neighbourhood: 'Villeray',
    city: 'Montréal',
    capacity: 20,
    fee: { model: 'flat', amount: 45 },
    availability: 'Wkday eves',
    description:
      'Green-walled photo studio that doubles as a workshop space. Blackout curtains, good speakers, and a tiny kitchen.',
    greatFor: ['📷 Shoots', '🌿 Plant swaps', '🎧 Listening parties'],
    owner: {
      id: 'camille-r',
      name: 'Camille Roy',
      avatarEmoji: '🪴',
      title: 'Owner, Studio Verde',
      joined: 'Joined 2025',
      vibes: ['Well-equipped', 'Flexible', 'Late nights'],
    },
  },
  {
    id: 'maison-mahjong',
    name: 'Maison Mahjong',
    emoji: '🀄️',
    category: 'lobby',
    neighbourhood: 'Chinatown',
    city: 'Montréal',
    capacity: 40,
    fee: { model: 'revShare', amount: 25 },
    availability: 'Fri–Sat eves',
    description:
      'Ground-floor lobby lounge with low tables and warm lighting. Regulars play late; organizers are welcome to take over the room.',
    greatFor: ['🀄️ Game nights', '🍸 Mocktail socials', '🎧 Listening parties'],
    owner: {
      id: 'wei-l',
      name: 'Wei Lam',
      avatarEmoji: '🀄️',
      title: 'Owner, Maison Mahjong',
      joined: 'Joined 2022',
      vibes: ['Lively', 'Late nights', 'Drinks on site'],
    },
  },
  {
    id: 'cour-arriere',
    name: 'Cour Arrière',
    emoji: '🌳',
    category: 'backyard',
    neighbourhood: 'Rosemont',
    city: 'Montréal',
    capacity: 35,
    fee: { model: 'free' },
    availability: 'Summer weekends',
    description:
      'Shaded backyard behind a triplex with picnic tables and a barbecue. Neighbours are used to the noise and usually join in.',
    greatFor: ['🔥 Barbecues', '🎶 Jam sessions', '🌱 Plant swaps'],
    owner: {
      id: 'thomas-g',
      name: 'Thomas Gagnon',
      avatarEmoji: '🌳',
      title: 'Host, Cour Arrière',
      joined: 'Joined 2025',
      vibes: ['Outdoors', 'Bring your own', 'Summer only'],
    },
  },
];

export function getSpace(id: string): Space | undefined {
  return SPACES.find((space) => space.id === id);
}

export const THREADS: Thread[] = [
  {
    id: 'thread-sophie',
    spaceId: 'la-petite-tasse',
    counterpartName: 'Sophie T.',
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
        authorName: 'Sophie T.',
      },
      {
        id: 'm2',
        body: 'Hey Sophie! We’re looking at Saturday 22nd, 6:30–9pm. Would that work for the café?',
        mine: true,
        authorName: 'You',
      },
      {
        id: 'm3',
        body: 'That works perfectly! We close at 6 so we can clear the floor for you. We’d love to do a special menu for the evening too 🎉',
        mine: false,
        authorName: 'Sophie T.',
      },
    ],
  },
  {
    id: 'thread-ali',
    spaceId: 'studio-miro',
    counterpartName: 'Ali M.',
    counterpartAvatar: '🧑‍🎨',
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
    id: 'thread-jean-luc',
    spaceId: 'foliar-co',
    counterpartName: 'Jean-Luc B.',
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
        authorName: 'Jean-Luc B.',
      },
      { id: 'm2', body: 'Amazing — should we bring our own soil?', mine: true, authorName: 'You' },
      {
        id: 'm3',
        body: 'Approved! See you Sunday the 20th. We’ll cover the soil.',
        mine: false,
        authorName: 'Jean-Luc B.',
      },
    ],
  },
  {
    id: 'thread-marie-eve',
    spaceId: 'loom-atelier',
    counterpartName: 'Marie-Ève D.',
    counterpartAvatar: '🧵',
    status: 'new',
    preview: 'Hi there, tell me more about your craft night…',
    dateLabel: 'Yesterday · March 7',
    request: {
      id: 'req-craft-night',
      title: 'Weaving 101 Craft Night',
      description: 'Beginner-friendly weaving night, materials sold at cost.',
      headcount: '~12 people',
      date: 'Fri April 11',
      time: '7 – 9:30pm',
      ticketPrice: '$30/ticket',
      status: 'new',
    },
    messages: [
      {
        id: 'm1',
        body: 'Hi there, tell me more about your craft night — how many looms would you need?',
        mine: false,
        authorName: 'Marie-Ève D.',
      },
    ],
  },
];

export function getThread(id: string): Thread | undefined {
  return THREADS.find((thread) => thread.id === id);
}

export const PROFILE: Profile = {
  name: 'Jo',
  bio: 'Hosting cozy flower & mahjong nights around Montréal 🌸',
  city: 'Montréal',
  stats: {
    eventsOrganized: 14,
    totalAttendees: 287,
    spacesUsed: 5,
  },
  upcoming: [
    {
      id: 'ev-flower',
      title: 'Sunday Flower Workshop',
      spaceName: 'The Paper Crane',
      date: 'Jun 21',
    },
    {
      id: 'ev-mahjong',
      title: 'Mahjong & Mocktails',
      spaceName: 'Maison Mahjong',
      date: 'Jun 28',
    },
  ],
  favouriteSpaceIds: ['the-paper-crane', 'studio-verde'],
};
