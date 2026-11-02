import type { Lot } from '@/types';

/**
 * The four works from the mockup, for looking at an empty product.
 *
 * A marketplace with nothing in it cannot be judged — you cannot tell
 * whether the grid works, whether the countdowns read, or whether a
 * card is the right height, because there is nothing in any of them.
 * These exist so the design can be reviewed before a real artist has
 * listed anything.
 *
 * They are never written to Firestore. They appear only when the real
 * collection comes back empty, they carry a `demo-` id so every screen
 * can tell what they are, and bidding on one is refused rather than
 * faked. The site is live on a public domain: a visitor who cannot see
 * that these are examples has been lied to, which is worth more than a
 * populated-looking page.
 */
export type DemoLot = Lot & {
  /** Two-tone stand-in for the photograph, so nothing is misattributed. */
  palette: [string, string];
};

/** Minutes from load until each closes — the mockup's own figures. */
const CLOSES_IN = {
  blueHours: 2 * 60 + 14,
  noFourteen: 62,
  solitude: 2 * 60 + 47,
  valleyLight: 5 * 60 + 11,
};

function endingIn(minutes: number): Date {
  return new Date(Date.now() + minutes * 60 * 1000);
}

function lot(
  id: string,
  title: string,
  artistName: string,
  medium: string,
  dimensions: string,
  currentCents: number,
  bidCount: number,
  minutesLeft: number,
  palette: [string, string],
  description: string,
): DemoLot {
  return {
    id: `demo-${id}`,
    artistId: `demo-artist-${id}`,
    artistName,
    title,
    description,
    medium,
    dimensions,
    photos: [],
    city: 'Philadelphia',
    // Back-derived so the card's "current bid" matches the mockup and the
    // minimum next bid still makes sense.
    startingCents: Math.round(currentCents * 0.4),
    incrementCents: 5000,
    endsAt: endingIn(minutesLeft),
    highestCents: currentCents,
    highestBidderName: 'A collector',
    bidCount,
    createdAt: null,
    palette,
  };
}

export const DEMO_LOTS: DemoLot[] = [
  lot(
    'blue-hours',
    'Blue Hours',
    'Maya Chen',
    'Oil on canvas',
    '36 × 48 in (91 × 122 cm)',
    124000,
    18,
    CLOSES_IN.blueHours,
    ['#4C5B9E', '#E0776B'],
    '“Blue Hours” explores the strange quiet that falls over a city immediately after sunset, when the day’s energy fades and a more reflective kind of life emerges. Painted in rich, layered oils, the work captures the glow, distance, and emotional stillness of that in-between time.',
  ),
  lot(
    'no-14',
    'No. 14',
    'Elliot Park',
    'Acrylic on panel',
    '30 × 30 in (76 × 76 cm)',
    210000,
    11,
    CLOSES_IN.noFourteen,
    ['#E8A33D', '#C9452F'],
    'Gestural colour laid down fast and left alone. Part of an ongoing series of untitled studies made in a single sitting each.',
  ),
  lot(
    'solitude',
    'Solitude',
    'Riya Sharma',
    'Oil on linen',
    '24 × 36 in (61 × 91 cm)',
    52000,
    6,
    CLOSES_IN.solitude,
    ['#BFA48C', '#5E4B42'],
    'A portrait turned away from the viewer, painted in muted earth tones. The sitter is a friend of the artist who asked not to be named.',
  ),
  lot(
    'valley-light',
    'Valley Light',
    'Daniel Cruz',
    'Oil on canvas',
    '40 × 30 in (102 × 76 cm)',
    84000,
    9,
    CLOSES_IN.valleyLight,
    ['#8FA85B', '#3F5B3A'],
    'Late afternoon over farmland, worked up from sketches made on the same hillside across three summers.',
  ),
];

/** True for anything from this file. Screens use it to refuse real actions. */
export function isDemoLot(lot: { id: string }): boolean {
  return lot.id.startsWith('demo-');
}

export function findDemoLot(id: string | undefined): DemoLot | undefined {
  return DEMO_LOTS.find((lot) => lot.id === id);
}

/** The demo palette for a lot, if it has one. */
export function demoPalette(lot: { id: string }): [string, string] | undefined {
  return DEMO_LOTS.find((demo) => demo.id === lot.id)?.palette;
}
