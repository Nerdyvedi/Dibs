import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';

/**
 * The supplied "dibs." wordmark, unaltered.
 *
 * The asset is a brand sheet — the mark plus a caption beneath it — so it is
 * shown at its own proportions inside a window that crops to the mark, the
 * same way the approved prototype does. It is never stretched or redrawn.
 */
const WORDMARK = require('@/assets/brand/dibs-wordmark.webp');
const SOURCE_ASPECT = 808 / 255;

const SIZES = {
  regular: { width: 98, height: 40, imageWidth: 173, left: -37, top: -6 },
  compact: { width: 76, height: 34, imageWidth: 137, left: -30, top: -4 },
} as const;

export function Wordmark({ compact = false }: { compact?: boolean }) {
  const size = SIZES[compact ? 'compact' : 'regular'];
  return (
    <View style={[styles.window, { width: size.width, height: size.height }]}>
      <Image
        source={WORDMARK}
        alt="dibs."
        accessibilityLabel="dibs."
        contentFit="fill"
        style={{
          position: 'absolute',
          left: size.left,
          top: size.top,
          width: size.imageWidth,
          height: size.imageWidth / SOURCE_ASPECT,
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  window: {
    overflow: 'hidden',
    position: 'relative',
  },
});
