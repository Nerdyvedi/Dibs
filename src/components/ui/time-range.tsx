import { ScrollView, StyleSheet, View } from 'react-native';

import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';

type TimeRangeProps = {
  start: number | null;
  end: number | null;
  onChange: (start: number | null, end: number | null) => void;
};

/** Half-hour steps from 8am to 11pm, as minutes since midnight. */
const OPTIONS = Array.from({ length: 31 }, (_, index) => 8 * 60 + index * 30);

export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour >= 12 ? 'pm' : 'am';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return minute === 0 ? `${display}${suffix}` : `${display}:${minute}${suffix}`;
}

/** "6:30pm – 9pm", the shape the request card already expects. */
export function formatRange(start: number, end: number): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/**
 * Start and end time as two rows of choices rather than free text.
 *
 * Picking the start clears an end that is now in the past, so the pair cannot
 * end up describing an event that finishes before it begins — which a text
 * field happily allowed.
 */
export function TimeRange({ start, end, onChange }: TimeRangeProps) {
  return (
    <View style={styles.wrapper}>
      <Text variant="caption">Starts</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.row}>
        {OPTIONS.map((minutes) => (
          <Pill
            key={minutes}
            label={formatTime(minutes)}
            selected={start === minutes}
            onPress={() => onChange(minutes, end !== null && end <= minutes ? null : end)}
          />
        ))}
      </ScrollView>

      <Text variant="caption" style={styles.endLabel}>
        Ends
      </Text>
      {start === null ? (
        <Text variant="caption" color={Colors.inkFaint}>
          Pick a start time first.
        </Text>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.row}>
          {OPTIONS.filter((minutes) => minutes > start).map((minutes) => (
            <Pill
              key={minutes}
              label={formatTime(minutes)}
              selected={end === minutes}
              onPress={() => onChange(start, minutes)}
            />
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  row: {
    gap: Spacing.sm,
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.lg,
  },
  endLabel: {
    paddingTop: Spacing.sm,
  },
});
