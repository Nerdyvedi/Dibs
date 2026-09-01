import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import { Border, Colors, Radii, Spacing } from '@/constants/theme';

import { Text } from './text';

type PillProps = {
  label: string;
  selected?: boolean;
  onPress?: () => void;
};

/** Filter chip. Selected state fills with ink, the way the mockup's "All" chip does. */
export function Pill({ label, selected = false, onPress }: PillProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.pill,
        selected && styles.pillSelected,
        pressed && styles.pressed,
      ]}>
      <Text variant="label" color={selected ? Colors.onInk : Colors.ink}>
        {label}
      </Text>
    </Pressable>
  );
}

type BadgeProps = {
  label: string;
  /** Tint from `CategoryTints` / `StatusTints`; defaults to white. */
  tint?: string;
  style?: StyleProp<ViewStyle>;
};

/** Small outlined tag: capacity, fee model, availability, status. */
export function Badge({ label, tint = Colors.surface, style }: BadgeProps) {
  return (
    <View style={[styles.badge, { backgroundColor: tint }, style]}>
      <Text variant="label" style={styles.badgeLabel}>
        {label}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  pill: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pillSelected: {
    backgroundColor: Colors.ink,
  },
  pressed: {
    opacity: 0.75,
  },
  badge: {
    paddingHorizontal: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    alignSelf: 'flex-start',
  },
  badgeLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
});
