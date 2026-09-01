import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View, type ViewProps, type ViewStyle } from 'react-native';

import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';

import { Text } from './text';

type CardProps = ViewProps & {
  children: ReactNode;
  /** Drop the offset shadow for cards nested inside another outlined surface. */
  flat?: boolean;
  onPress?: () => void;
};

/** White surface with the signature outline and hard offset shadow. */
export function Card({ children, flat, onPress, style, ...rest }: CardProps) {
  const cardStyle: ViewStyle[] = [styles.card, ...(flat ? [] : [hardShadow(4) as ViewStyle])];

  if (onPress) {
    return (
      <Pressable
        onPress={onPress}
        style={({ pressed }) => [...cardStyle, pressed && styles.pressed, style as ViewStyle]}
        {...rest}>
        {children}
      </Pressable>
    );
  }

  return (
    <View style={[...cardStyle, style]} {...rest}>
      {children}
    </View>
  );
}

/** Recessed tile used for the numeric stats on the profile screen. */
export function StatTile({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.statTile}>
      <Text variant="display" style={styles.statValue}>
        {value}
      </Text>
      <Text variant="caption" style={styles.statLabel}>
        {label}
      </Text>
    </View>
  );
}

/** Outlined box with a small uppercase key and a bold value. */
export function FactTile({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.factTile}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <Text variant="heading" style={styles.factValue}>
        {value}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    padding: Spacing.lg,
  },
  pressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
    boxShadow: `2px 2px 0px ${Colors.ink}`,
  },
  statTile: {
    flex: 1,
    minWidth: 96,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
  statValue: {
    fontSize: 26,
    lineHeight: 30,
  },
  statLabel: {
    textAlign: 'center',
  },
  factTile: {
    flex: 1,
    gap: Spacing.xs,
    padding: Spacing.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
  },
  factValue: {
    fontSize: 16,
  },
});
