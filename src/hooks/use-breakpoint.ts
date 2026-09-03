import { useWindowDimensions } from 'react-native';

/**
 * Width at which the layout switches from the phone arrangement to the
 * desktop one from the mockups: navigation moves to the top, the inbox sits
 * beside the conversation, and the space detail splits into two columns.
 */
export const WIDE_BREAKPOINT = 900;

/** Between phone and desktop — wide enough for a two-column card grid. */
export const MEDIUM_BREAKPOINT = 640;

export function useIsWide(): boolean {
  const { width } = useWindowDimensions();
  return width >= WIDE_BREAKPOINT;
}

/** Number of space cards per row. */
export function useGridColumns(): number {
  const { width } = useWindowDimensions();
  if (width >= WIDE_BREAKPOINT) return 3;
  if (width >= MEDIUM_BREAKPOINT) return 2;
  return 1;
}
