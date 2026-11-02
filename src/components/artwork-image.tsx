import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';

import { Border, Colors, Radii } from '@/constants/theme';

/**
 * How far the frame will stretch to match a piece before it gives up
 * and letterboxes instead.
 *
 * Without a limit, a tall canvas on a wide browser window becomes a
 * frame several screens high, and a panorama becomes a letterbox slit.
 * Roughly 3:2 either way covers nearly everything anybody paints; past
 * that, `contain` still shows the whole piece, just with a mat around
 * it.
 */
const TALLEST = 0.66;
const WIDEST = 2.2;

type ArtworkImageProps = {
  uri?: string;
  /** Used until the image reports its own dimensions, and if it never does. */
  fallbackHeight?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A photograph of a work, shown whole and at its own proportions.
 *
 * Artwork is the one image in this app that must not be cropped. A room
 * can be framed to a shape — the listing picker crops those to 4:3 on
 * purpose — but a painting that arrives as a portrait and is displayed
 * as a landscape has had part of it taken away, and this is the only
 * look a bidder gets before committing money.
 *
 * So the frame takes the piece's aspect ratio rather than the piece
 * being fitted to the frame. Letterboxing a tall canvas inside a fixed
 * box technically shows all of it, but shows it small and surrounded by
 * dead space, which is its own way of not really showing it.
 */
export function ArtworkImage({ uri, fallbackHeight = 360, style }: ArtworkImageProps) {
  const [ratio, setRatio] = useState<number | null>(null);

  const shape =
    ratio != null
      ? { aspectRatio: Math.min(WIDEST, Math.max(TALLEST, ratio)) }
      : { height: fallbackHeight };

  return (
    <View style={[styles.frame, shape, style]}>
      {uri ? (
        <Image
          source={{ uri }}
          style={styles.photo}
          contentFit="contain"
          transition={200}
          onLoad={({ source }) => {
            if (source.width > 0 && source.height > 0) {
              setRatio(source.width / source.height);
            }
          }}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <RNText style={styles.placeholder}>🖼️</RNText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    // Reads as a mat around the work rather than as a gap, on the
    // occasions a piece is extreme enough to need one.
    backgroundColor: Colors.surfaceSunken,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    fontSize: 64,
  },
});
