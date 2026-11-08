import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';

type StepperProps = {
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  /**
   * How much each tap moves. One is right for a headcount someone is holding
   * under a venue's limit; a venue saying how many it holds is estimating, and
   * making them tap thirty times to say "thirty" is worse than the precision
   * is worth.
   */
  step?: number;
  /** Shown under the control, e.g. "This space holds 24". */
  hint?: string;
  /**
   * Replaces `hint` at the ceiling. The default suits an organizer bumping
   * into a venue's limit; a host setting that limit is not hitting anyone's
   * ceiling but their own, so they say something else.
   */
  maxHint?: string;
};

/**
 * Plus/minus counter for headcount.
 *
 * Typing "~20 people" into a text field gave the host a string to interpret
 * and made capacity uncheckable. A number can be held below the space's
 * capacity, which is the one constraint a host cares about most.
 */
export function Stepper({
  value,
  onChange,
  min = 1,
  max = 999,
  step = 1,
  hint,
  maxHint = 'That’s the most this space holds.',
}: StepperProps) {
  const atMin = value <= min;
  const atMax = value >= max;

  return (
    <View style={styles.wrapper}>
      <View style={styles.row}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Fewer people"
          disabled={atMin}
          onPress={() => onChange(Math.max(min, value - step))}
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
          onPress={() => onChange(Math.min(max, value + step))}
          style={({ pressed }) => [
            styles.button,
            atMax && styles.disabled,
            pressed && !atMax && styles.pressed,
          ]}>
          <Text variant="heading">＋</Text>
        </Pressable>
      </View>

      {hint ? (
        <Text variant="caption" color={atMax ? Colors.eyebrow : Colors.inkMuted}>
          {atMax ? maxHint : hint}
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
