import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { WEEKDAYS, WEEKDAY_LABELS } from '@/lib/availability';
import type { Weekday } from '@/types';

type DatePickerProps = {
  value: Date | null;
  onChange: (date: Date) => void;
  /** Days the space actually opens. Others are shown but not selectable. */
  allowedDays?: Weekday[];
  /** ISO dates already taken by an approved booking. */
  bookedDates?: string[];
};

/** Local YYYY-MM-DD. toISOString would shift the day for anyone behind UTC. */
export function toISODate(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

const MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

function sameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

/** JS weeks start on Sunday; this calendar starts on Monday like the filters. */
function weekdayOf(date: Date): Weekday {
  return WEEKDAYS[(date.getDay() + 6) % 7];
}

/**
 * Month grid, written from scratch rather than pulled in.
 *
 * The community date picker is a native module, which would end Expo Go
 * support, and the platform pickers look nothing like each other or like this
 * app. A grid is a hundred lines and works identically on a phone and in a
 * browser.
 *
 * Dates the host does not open are disabled rather than hidden, so the pattern
 * of a space's availability is visible at a glance — and an organizer cannot
 * ask for a Tuesday from someone who only opens at weekends.
 */
export function DatePicker({ value, onChange, allowedDays, bookedDates = [] }: DatePickerProps) {
  const today = startOfDay(new Date());
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));

  const weeks = useMemo(() => {
    const first = new Date(month.getFullYear(), month.getMonth(), 1);
    const daysInMonth = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    // Monday-first offset for the blank cells before the 1st.
    const lead = (first.getDay() + 6) % 7;

    const cells: (Date | null)[] = Array.from({ length: lead }, () => null);
    for (let day = 1; day <= daysInMonth; day += 1) {
      cells.push(new Date(month.getFullYear(), month.getMonth(), day));
    }
    while (cells.length % 7 !== 0) cells.push(null);

    return Array.from({ length: cells.length / 7 }, (_, index) =>
      cells.slice(index * 7, index * 7 + 7),
    );
  }, [month]);

  function shiftMonth(delta: number) {
    setMonth((current) => new Date(current.getFullYear(), current.getMonth() + delta, 1));
  }

  // Nothing to gain from paging backwards past the current month.
  const canGoBack =
    month.getFullYear() > today.getFullYear() ||
    (month.getFullYear() === today.getFullYear() && month.getMonth() > today.getMonth());

  return (
    <View style={styles.wrapper}>
      <View style={styles.header}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Previous month"
          disabled={!canGoBack}
          onPress={() => shiftMonth(-1)}
          hitSlop={8}
          style={({ pressed }) => [styles.arrow, !canGoBack && styles.arrowDisabled, pressed && styles.pressed]}>
          <Text variant="label">←</Text>
        </Pressable>

        <Text variant="heading">
          {MONTHS[month.getMonth()]} {month.getFullYear()}
        </Text>

        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Next month"
          onPress={() => shiftMonth(1)}
          hitSlop={8}
          style={({ pressed }) => [styles.arrow, pressed && styles.pressed]}>
          <Text variant="label">→</Text>
        </Pressable>
      </View>

      <View style={styles.row}>
        {WEEKDAYS.map((day) => (
          <Text key={day} variant="caption" style={styles.weekdayLabel}>
            {WEEKDAY_LABELS[day].charAt(0)}
          </Text>
        ))}
      </View>

      {weeks.map((week, weekIndex) => (
        <View key={weekIndex} style={styles.row}>
          {week.map((date, dayIndex) => {
            if (!date) return <View key={dayIndex} style={styles.cell} />;

            const past = date < today;
            const offDay = allowedDays?.length ? !allowedDays.includes(weekdayOf(date)) : false;
            const booked = bookedDates.includes(toISODate(date));
            const disabled = past || offDay || booked;
            const selected = value ? sameDay(date, value) : false;

            return (
              <Pressable
                key={dayIndex}
                accessibilityRole="button"
                accessibilityState={{ selected, disabled }}
                accessibilityLabel={date.toDateString()}
                disabled={disabled}
                onPress={() => onChange(date)}
                style={({ pressed }) => [
                  styles.cell,
                  styles.day,
                  selected && styles.daySelected,
                  disabled && styles.dayDisabled,
                  booked && styles.dayBooked,
                  pressed && !disabled && styles.pressed,
                ]}>
                <Text
                  variant="label"
                  color={selected ? Colors.onInk : disabled ? Colors.inkFaint : Colors.ink}
                  style={booked ? styles.bookedText : undefined}>
                  {date.getDate()}
                </Text>
              </Pressable>
            );
          })}
        </View>
      ))}

      {allowedDays?.length || bookedDates.length > 0 ? (
        <Text variant="caption" style={styles.note}>
          Greyed-out days are ones this space doesn’t open
          {bookedDates.length > 0 ? '; struck-through dates are already booked' : ''}.
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: Spacing.sm,
  },
  arrow: {
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.xs,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  pressed: {
    opacity: 0.6,
  },
  row: {
    flexDirection: 'row',
  },
  weekdayLabel: {
    flex: 1,
    textAlign: 'center',
  },
  cell: {
    flex: 1,
    aspectRatio: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  day: {
    borderRadius: Radii.sm,
  },
  daySelected: {
    backgroundColor: Colors.ink,
  },
  dayDisabled: {
    opacity: 0.45,
  },
  dayBooked: {
    backgroundColor: '#F1E2DD',
  },
  bookedText: {
    textDecorationLine: 'line-through',
  },
  note: {
    paddingTop: Spacing.sm,
  },
});
