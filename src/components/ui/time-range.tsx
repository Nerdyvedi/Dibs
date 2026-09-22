import { ScrollView, StyleSheet, View } from 'react-native';

import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { formatTime, START_TIMES } from '@/lib/time';

const OPTIONS = START_TIMES;

// Re-exported so the request screen keeps its one import; the definitions
// live in lib/time, which a test can reach.
export { formatDuration, formatRange, formatTime, formatWindow, START_TIMES } from '@/lib/time';

type TimeRangeProps = {
  start: number | null;
  end: number | null;
  onChange: (start: number | null, end: number | null) => void;
};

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
