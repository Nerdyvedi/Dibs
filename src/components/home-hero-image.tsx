import { Image, type ImageSource } from 'expo-image';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

/**
 * The homepage hero photo.
 *
 * TO SWAP IN THE REAL PHOTO: put the file in assets/images/ and change this to
 *   const HERO_PHOTO: ImageSource | number | null = require('../../assets/images/home-hero.jpg');
 * Nothing else needs to change. Use something at least 1600px wide; it is
 * cropped to fill, anchored right so faces on the right survive narrow screens.
 */
const HERO_PHOTO: ImageSource | number | null = null;

/**
 * Stand-in until the real photo arrives: warm candlelight-coloured blooms on
 * a terracotta wash, so the page has the right temperature while we wait and
 * nobody mistakes it for a broken image.
 */
const BLOOMS: { size: number; top: `${number}%`; left: `${number}%`; color: string }[] = [
  { size: 260, top: '-10%', left: '55%', color: 'rgba(255, 214, 160, 0.55)' },
  { size: 180, top: '45%', left: '70%', color: 'rgba(255, 236, 200, 0.45)' },
  { size: 220, top: '30%', left: '15%', color: 'rgba(214, 120, 70, 0.35)' },
  { size: 120, top: '8%', left: '28%', color: 'rgba(255, 244, 220, 0.55)' },
  { size: 90, top: '68%', left: '40%', color: 'rgba(255, 220, 170, 0.6)' },
  { size: 60, top: '20%', left: '85%', color: 'rgba(255, 250, 235, 0.7)' },
];

export function HomeHeroImage({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.frame, style]} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {HERO_PHOTO ? (
        <Image
          source={HERO_PHOTO}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          contentPosition="right center"
          transition={250}
          accessibilityIgnoresInvertColors
        />
      ) : (
        BLOOMS.map((bloom, index) => (
          <View
            key={index}
            style={[
              styles.bloom,
              {
                width: bloom.size,
                height: bloom.size,
                top: bloom.top,
                left: bloom.left,
                backgroundColor: bloom.color,
                boxShadow: `0px 0px ${bloom.size / 2}px ${bloom.size / 4}px ${bloom.color}`,
              },
            ]}
          />
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    overflow: 'hidden',
    backgroundColor: '#C9774A',
  },
  bloom: {
    position: 'absolute',
    borderRadius: 999,
  },
});
