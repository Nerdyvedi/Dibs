/**
 * Artful design tokens.
 *
 * A second, self-contained palette rather than a change to the Dibs one.
 * The venue marketplace still uses those tokens on this branch, and
 * quietly repainting its screens from here would break them — these two
 * products look nothing alike on purpose. Nothing in this file is
 * imported by anything on `main`.
 *
 * Where Dibs is cream, mustard and hard offset shadows, Artful is a
 * gallery wall: white, generous space, hairline rules, and black as the
 * only strong colour. The work is supposed to be the loudest thing on
 * the page, which means almost nothing else can be.
 */

export const Art = {
  /** Page canvas — faintly warm, so white cards lift off it. */
  background: '#FAF9F7',
  surface: '#FFFFFF',
  /** Hero and banner fills. */
  surfaceMuted: '#F2F0ED',

  ink: '#141414',
  inkMuted: '#6B6660',
  inkFaint: '#9C968E',
  onInk: '#FFFFFF',

  /**
   * Hairline, not an outline. Dibs draws 2px borders because its whole
   * look is drawn edges; here a border is there to separate, not to be
   * seen.
   */
  line: '#E6E3DF',
  lineStrong: '#D4D0CA',

  /** A live auction, and nothing else. Scarcity is the only thing that
   *  earns red on a page selling other people's work. */
  live: '#DC2626',
  liveSoft: '#FEE9E9',

  /** You are winning. */
  leading: '#1F7A4D',
  leadingSoft: '#E4F4EB',

  /** You have been outbid — a warning, not a failure. */
  outbid: '#B45309',
  outbidSoft: '#FDF1DC',
} as const;

export const ArtSpacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
  xxxxl: 72,
} as const;

export const ArtRadii = {
  sm: 6,
  md: 10,
  lg: 16,
  pill: 999,
} as const;

/**
 * Soft and low, unlike the Dibs offset shadow. A gallery card should
 * look like it is resting on the wall, not stuck to it.
 */
export function softShadow(y = 2, blur = 8, alpha = 0.06) {
  return { boxShadow: `0px ${y}px ${blur}px rgba(0,0,0,${alpha})` } as const;
}

/** Wider than the Dibs cap: this layout is a gallery grid, not a form. */
export const ArtMaxWidth = 1200;
