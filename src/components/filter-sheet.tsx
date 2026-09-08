import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
} from '@/lib/availability';
import type { TimeSlot, Weekday } from '@/types';

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  neighbourhoods: string[];
  neighbourhood: string | null;
  onNeighbourhood: (value: string | null) => void;
  days: Weekday[];
  onToggleDay: (day: Weekday) => void;
  slots: TimeSlot[];
  onToggleSlot: (slot: TimeSlot) => void;
  /** How many spaces the current selection leaves. */
  resultCount: number;
  onClear: () => void;
};

/**
 * Neighbourhood and availability filters, kept out of the way until asked for.
 *
 * These used to sit permanently above the results as three rows of chips —
 * roughly a screen of controls before the first space. Most people take the
 * first thing that fits; only some want to narrow by day. This follows the
 * pattern Airbnb uses: one row of categories always visible, everything else
 * behind a button that says how many filters are on.
 */
export function FilterSheet({
  visible,
  onClose,
  neighbourhoods,
  neighbourhood,
  onNeighbourhood,
  days,
  onToggleDay,
  slots,
  onToggleSlot,
  resultCount,
  onClear,
}: FilterSheetProps) {
  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        {/* Tapping outside closes, the way a sheet is expected to behave. */}
        <Pressable style={styles.backdropFill} onPress={onClose} accessibilityLabel="Close filters" />

        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text variant="title">Filters</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text variant="heading" color={Colors.inkMuted}>
                ✕
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {neighbourhoods.length > 1 && (
              <View style={styles.section}>
                <Text variant="eyebrow" color={Colors.inkFaint}>
                  Neighbourhood
                </Text>
                <View style={styles.pills}>
                  <Pill
                    label="Anywhere"
                    selected={neighbourhood === null}
                    onPress={() => onNeighbourhood(null)}
                  />
                  {neighbourhoods.map((area) => (
                    <Pill
                      key={area}
                      label={area}
                      selected={neighbourhood === area}
                      onPress={() => onNeighbourhood(area)}
                    />
                  ))}
                </View>
              </View>
            )}

            <View style={styles.section}>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                Days
              </Text>
              <View style={styles.pills}>
                {WEEKDAYS.map((day) => (
                  <Pill
                    key={day}
                    label={WEEKDAY_LABELS[day]}
                    selected={days.includes(day)}
                    onPress={() => onToggleDay(day)}
                  />
                ))}
              </View>
            </View>

            <View style={styles.section}>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                Time of day
              </Text>
              <View style={styles.pills}>
                {TIME_SLOTS.map((slot) => (
                  <Pill
                    key={slot}
                    label={TIME_SLOT_LABELS[slot]}
                    selected={slots.includes(slot)}
                    onPress={() => onToggleSlot(slot)}
                  />
                ))}
              </View>
            </View>
          </ScrollView>

          <View style={styles.footer}>
            <Pressable accessibilityRole="button" onPress={onClear} hitSlop={8}>
              <Text variant="label" color={Colors.eyebrow}>
                Clear all
              </Text>
            </Pressable>
            <Button
              label={`Show ${resultCount} space${resultCount === 1 ? '' : 's'}`}
              onPress={onClose}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  backdropFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    maxHeight: '85%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(4),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5DED4',
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  section: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5DED4',
  },
});
