import { Image } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Colors } from '@/constants/theme';

/**
 * The homepage hero photo: friends around a candlelit table.
 *
 * Cropped to fill whatever box the layout gives it, anchored a little right
 * of centre so the people laughing on the right survive a narrow crop.
 */
const HERO_PHOTO = require('../../assets/images/home-hero.webp');

export function HomeHeroImage({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.frame, style]}>
      <Image
        source={HERO_PHOTO}
        style={StyleSheet.absoluteFill}
        contentFit="cover"
        contentPosition={{ left: '60%', top: '40%' }}
        transition={250}
        accessibilityLabel="Friends laughing around a candlelit dinner table"
      />
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    // Close to the photo's own tones, so the box never flashes cream.
    backgroundColor: '#5A3A24',
    borderColor: Colors.surface,
  },
});
