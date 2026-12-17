/**
 * Tokens for the venue-discovery surfaces: the homepage, Favourites, and the
 * header and venue detail they share.
 *
 * These follow the approved v4 design (white, Inter, near-black type, one
 * coral accent), which is deliberately quieter than the app-wide theme in
 * `theme.ts`. They are kept separate so the rest of the app — hosting,
 * concierge, messages — is not restyled as a side effect.
 */

import { useWindowDimensions } from 'react-native';

import { Fonts } from '@/constants/theme';

export const D = {
  ink: '#191919',
  /** Card meta, counts and other supporting text. */
  muted: '#686868',
  /** Hero supporting copy, a touch warmer. */
  warmMuted: '#575552',
  /** Card purpose sentence. */
  body: '#282828',
  faint: '#737373',
  line: '#e9e9e9',
  page: '#ffffff',
  hero: '#f8f6f3',
  /** Photo placeholder and chips. */
  soft: '#f4f4f3',
  coral: '#ff6256',
  /** The Search button fill. */
  coralButton: '#ff6759',
  /** Saved heart. */
  coralHeart: '#f05e51',
  favBadgeBg: '#ffefec',
  favBadgeInk: '#9c3028',
} as const;

export const DFonts = {
  regular: Fonts.body,
  medium: Fonts.bodyMedium,
  semi: Fonts.bodySemiBold,
  bold: Fonts.bodyBold,
} as const;

/** Content max width, outer padding included. */
export const DISCOVERY_MAX_WIDTH = 1440;
export const HEADER_HEIGHT = 74;

/** Breakpoints from the approved prototype. */
export const BP = {
  /** Four columns at and above. */
  wide: 1160,
  /** Three columns at and above; two below. */
  medium: 780,
  /** Phone arrangement below. */
  phone: 600,
} as const;

export type DiscoveryLayout = {
  width: number;
  isPhone: boolean;
  isTabletOrPhone: boolean;
  columns: number;
  /** Horizontal page padding. */
  gutter: number;
  columnGap: number;
  rowGap: number;
  /** Photo width ÷ height on cards. */
  photoAspect: number;
};

export function discoveryLayout(width: number): DiscoveryLayout {
  const isPhone = width < BP.phone;
  const isTabletOrPhone = width < BP.medium;
  const columns = width >= BP.wide ? 4 : width >= BP.medium ? 3 : 2;
  const gutter = isPhone ? (width < 356 ? 12 : 16) : isTabletOrPhone ? 22 : width < BP.wide ? 32 : 48;
  return {
    width,
    isPhone,
    isTabletOrPhone,
    columns,
    gutter,
    columnGap: isPhone ? 13 : isTabletOrPhone ? 17 : 22,
    rowGap: isPhone || isTabletOrPhone ? 24 : 32,
    photoAspect: isPhone ? 1.24 : 1.38,
  };
}

export function useDiscoveryLayout(): DiscoveryLayout {
  const { width } = useWindowDimensions();
  return discoveryLayout(width);
}
