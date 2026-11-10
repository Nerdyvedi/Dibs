/**
 * Dibs design tokens.
 *
 * Derived from the 2026 homepage redesign: a warm cream canvas, soft white
 * cards with hairline borders and a diffuse shadow, one rust accent for every
 * call to action, and Fraunces display type over Inter.
 *
 * The previous look (mustard bar, thick black outlines, hard offset shadows)
 * lived entirely in these tokens, which is why changing them here restyles
 * every screen at once. Names are kept so nothing downstream had to move.
 */

import { Platform } from 'react-native';

import type { SpaceCategory } from '@/types';

export const Colors = {
  /** Page canvas. */
  background: '#F6F1E9',
  /** Cards and raised surfaces. */
  surface: '#FFFFFF',
  /** Slightly recessed surface: stat tiles, the "how it works" band. */
  surfaceSunken: '#EFE6DA',

  /** Body copy, headlines, and the "selected" fill. */
  ink: '#242420',
  inkMuted: '#5E5A53',
  inkFaint: '#9A958C',
  /** Text sitting on top of ink or accent fills. */
  onInk: '#FFFFFF',

  /** Warm sand. A soft fill behind ink text: tags, avatars, progress. */
  brand: '#F2D9CB',
  brandSoft: '#FAEFE6',
  /** Terracotta, from the design brief. The call-to-action fill: buttons,
   *  the active tab rule, the hero underline. */
  accent: '#D96C45',
  accentSoft: '#F8E0D5',
  /**
   * Text links and eyebrows. A deeper cut of the accent, because #D96C45 on
   * the cream canvas is under 3:1 — fine for a filled button with bold white
   * type, too faint for a line of small text.
   */
  eyebrow: '#B4502B',

  /** Done, confirmed, agreed. The only green in the palette, so it means
   *  one thing wherever it appears. */
  success: '#2F7A4F',
  successSoft: '#DCEFD9',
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
  /** The hero's italic "together". */
  displayItalic: 'Fraunces_700Bold_Italic',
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

/** Hairline border on raised elements. Was a 2px ink outline. */
export const Border = {
  width: 1,
  color: '#E6DACB',
} as const;

/**
 * Raised-surface shadow: soft and warm-tinted.
 *
 * Kept under its old name so the ~20 call sites did not have to change. The
 * offset now scales the blur and lift rather than drawing a hard edge, so a
 * larger number still reads as "more raised".
 */
export function hardShadow(offset = 4, _color?: string) {
  return {
    boxShadow: `0px ${Math.round(offset / 2)}px ${offset * 4}px rgba(92, 52, 24, 0.10)`,
  } as const;
}

/** Widest the app content grows on a desktop browser. */
export const MaxContentWidth = 1120;

/** Narrower cap for reading- and form-shaped screens. */
export const MaxFormWidth = 520;

/** Extra breathing room above the custom tab bar. */
export const TabBarHeight = Platform.select({ ios: 64, default: 60 });
