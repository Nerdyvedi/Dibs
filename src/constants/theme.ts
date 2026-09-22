/**
 * Dibs design tokens.
 *
 * Derived from the product mockups: warm cream canvas, mustard brand bar,
 * thick near-black outlines with a hard offset shadow, chunky serif display
 * type over a neutral sans, and pastel tints that encode space category.
 */

import { Platform } from 'react-native';

import type { SpaceCategory } from '@/types';

export const Colors = {
  /** Page canvas. */
  background: '#FDF2E5',
  /** Cards and raised surfaces. */
  surface: '#FFFFFF',
  /** Slightly recessed surface, used for stat tiles. */
  surfaceSunken: '#F1EDE7',

  /** Outlines, body copy, and the "selected" fill. */
  ink: '#1C1917',
  inkMuted: '#6F6862',
  inkFaint: '#A39C95',
  /** Text sitting on top of ink or accent fills. */
  onInk: '#FDF2E5',

  /** Mustard brand, used for the nav bar and primary highlights. */
  brand: '#F6CE45',
  brandSoft: '#FCF0C6',
  /** Coral call to action. */
  accent: '#F0522F',
  accentSoft: '#FBDDD3',
  /** Section eyebrow labels. */
  eyebrow: '#9C3A1E',

  /** Done, confirmed, agreed. The only green in the palette, so it means
   *  one thing wherever it appears. */
  success: '#2F7A4F',
  successSoft: '#D9EBD3',
} as const;

/**
 * Pastel fills keyed by space category.
 *
 * Typed as a complete record on purpose: adding a category without a tint
 * should be a compile error rather than an undefined colour discovered on a
 * card somewhere.
 */
export const CategoryTints: Record<SpaceCategory, string> = {
  cafe: '#FCF3D2',
  restaurant: '#FBE0D8',
  bar: '#F6E3C0',
  gallery: '#F9E1EF',
  shop: '#FBE3CE',
  studio: '#E1EFD9',
  hall: '#EDE0F7',
  rooftop: '#DCE8F6',
  warehouse: '#E6E4E0',
  lobby: '#E0EAF8',
  backyard: '#E7E1F7',
  openSpace: '#DCEFD6',
};

/** Fills for the three fee models and for request/thread status. */
export const StatusTints = {
  free: '#D9EBD3',
  revShare: '#FBE9A8',
  flat: '#CFE4F5',
  new: '#E7DBF9',
  pending: '#FBE9A8',
  approved: '#D9EBD3',
  declined: '#F1E2DD',
} as const;

export const Fonts = {
  /** Fraunces — the chunky serif used for headlines and space names. */
  display: 'Fraunces_900Black',
  displayBold: 'Fraunces_700Bold',
  /** Inter — everything else. */
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  bodyBold: 'Inter_700Bold',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

export const Radii = {
  pill: 999,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 28,
} as const;

/** The signature outline: 2px near-black border on every raised element. */
export const Border = {
  width: 2,
  color: Colors.ink,
} as const;

/**
 * Hard offset shadow. RN 0.76+ supports the `boxShadow` style prop on the new
 * architecture, which renders a crisp shadow with no blur — unlike the legacy
 * `shadowOffset` API, which always feathers.
 */
export function hardShadow(offset = 4, color: string = Colors.ink) {
  return { boxShadow: `${offset}px ${offset}px 0px ${color}` } as const;
}

/** Widest the app content grows on a desktop browser. */
export const MaxContentWidth = 1120;

/** Narrower cap for reading- and form-shaped screens. */
export const MaxFormWidth = 520;

/** Extra breathing room above the custom tab bar. */
export const TabBarHeight = Platform.select({ ios: 64, default: 60 });
