import { Image } from 'expo-image';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';

type PhotoLightboxProps = {
  photos: string[];
  /** Index of the open photo, or null when closed. */
  index: number | null;
  onChange: (index: number | null) => void;
};

/**
 * Full-screen photo view.
 *
 * Listing photos are shown in small cover-cropped frames, which is right for
 * scanning but hides most of the room — the thing an organizer is actually
 * trying to judge. Here they are contained rather than cropped, so nothing is
 * cut off.
 */
export function PhotoLightbox({ photos, index, onChange }: PhotoLightboxProps) {
  if (index === null || !photos[index]) return null;

  const hasPrevious = index > 0;
  const hasNext = index < photos.length - 1;

  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => onChange(null)}>
      <View style={styles.backdrop}>
        <Pressable
          style={styles.backdropFill}
          accessibilityLabel="Close photo"
          onPress={() => onChange(null)}
        />

        <Image
          source={{ uri: photos[index] }}
          style={styles.photo}
          contentFit="contain"
          transition={150}
          accessibilityIgnoresInvertColors
        />

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Close"
          onPress={() => onChange(null)}
          hitSlop={8}
          style={[styles.control, styles.close]}>
          <Text variant="heading" color={Colors.surface}>
            ✕
          </Text>
        </Pressable>

        {hasPrevious && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Previous photo"
            onPress={() => onChange(index - 1)}
            hitSlop={8}
            style={[styles.control, styles.previous]}>
            <Text variant="heading" color={Colors.surface}>
              ←
            </Text>
          </Pressable>
        )}

        {hasNext && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Next photo"
            onPress={() => onChange(index + 1)}
            hitSlop={8}
            style={[styles.control, styles.next]}>
            <Text variant="heading" color={Colors.surface}>
              →
            </Text>
          </Pressable>
        )}

        {photos.length > 1 && (
          <View style={styles.counter}>
            <Text variant="label" color={Colors.surface}>
              {index + 1} / {photos.length}
            </Text>
          </View>
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(28, 25, 23, 0.92)',
  },
  backdropFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  photo: {
    width: '92%',
    height: '80%',
  },
  control: {
    position: 'absolute',
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
  close: {
    top: Spacing.xxl,
    right: Spacing.lg,
  },
  previous: {
    left: Spacing.lg,
  },
  next: {
    right: Spacing.lg,
  },
  counter: {
    position: 'absolute',
    bottom: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.18)',
  },
});
