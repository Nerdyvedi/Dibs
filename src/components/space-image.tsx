import { Image } from 'expo-image';
import { StyleSheet, Text as RNText, View, type StyleProp, type ViewStyle } from 'react-native';

import { CategoryTints } from '@/constants/theme';
import type { SpaceCategory } from '@/types';

type SpaceImageProps = {
  /** Cover URL — callers pass photos[0]. */
  photoUrl?: string;
  emoji: string;
  category: SpaceCategory;
  height: number;
  emojiSize?: number;
  style?: StyleProp<ViewStyle>;
};

/**
 * A listing's cover. Falls back to the emoji on its category tint when there's
 * no photo, which keeps seeded and half-finished listings looking deliberate
 * rather than broken.
 *
 * The photo sits inside a plain View so callers can pass ordinary view styles;
 * expo-image's own style prop takes ImageStyle, which is narrower.
 */
export function SpaceImage({
  photoUrl,
  emoji,
  category,
  height,
  emojiSize = 52,
  style,
}: SpaceImageProps) {
  return (
    <View
      style={[
        styles.frame,
        { height, backgroundColor: CategoryTints[category] },
        style,
      ]}>
      {photoUrl ? (
        <Image
          source={{ uri: photoUrl }}
          style={styles.photo}
          contentFit="cover"
          // Fades in over the category tint rather than flashing white.
          transition={200}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <RNText style={{ fontSize: emojiSize }}>{emoji}</RNText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
});
