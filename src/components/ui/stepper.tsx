import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';

type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /** Shown under the control, e.g. "This space holds 24". */
  hint?: string;
};

/**
 * Plus/minus counter for headcount.
 *
 * Typing "~20 people" into a text field gave the host a string to interpret
 * and made capacity uncheckable. A number can be held below the space's
 * capacity, which is the one constraint a host cares about most.
 */
export function Stepper({ value, onChange, min = 1, max = 999, hint }: StepperProps) {
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fewer people"
          disabled={atMin}
          onPress={() => onChange(Math.max(min, value - 1))}
          style={({ pressed }) => [
            styles.button,
            atMin && styles.disabled,
            pressed && !atMin && styles.pressed,
          ]}>
          <Text variant="heading">−</Text>
        </Pressable>

        <View style={styles.readout}>
          <Text variant="title">{value}</Text>
          <Text variant="caption">{value === 1 ? 'person' : 'people'}</Text>
        </View>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="More people"
          disabled={atMax}
          onPress={() => onChange(Math.min(max, value + 1))}
          style={({ pressed }) => [
            styles.button,
            atMax && styles.disabled,
            pressed && !atMax && styles.pressed,
          ]}>
          <Text variant="heading">＋</Text>
        </Pressable>
      </View>

      {hint ? (
        <Text variant="caption" color={atMax ? Colors.accent : Colors.inkMuted}>
          {atMax ? `That’s the most this space holds.` : hint}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  button: {
    width: 46,
    height: 46,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  disabled: {
    opacity: 0.35,
  },
  pressed: {
    opacity: 0.65,
  },
  readout: {
    alignItems: 'center',
    minWidth: 84,
  },
});
