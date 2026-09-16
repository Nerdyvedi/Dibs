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
import { CATEGORY_EMOJI, CATEGORY_LABELS } from '@/data/mock';
import type { SpaceCategory, TimeSlot, Weekday } from '@/types';

const CATEGORIES: SpaceCategory[] = ['cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];

/** Which part of the search was tapped, so the sheet opens on it. */
export type SearchFacet = 'where' | 'when' | 'what';

type FilterSheetProps = {
  visible: boolean;
  onClose: () => void;
  /** The facet the person tapped; its section is shown first. */
  focus?: SearchFacet;
  category: SpaceCategory | null;
  onCategory: (value: SpaceCategory | null) => void;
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
 * The three questions an organizer is actually asking — where, when, and what
 * kind of place — as one sheet.
 *
 * Whichever part of the search bar was tapped is shown first, so tapping
 * "When" does not open onto a list of neighbourhoods.
 */
export function FilterSheet({
  visible,
  onClose,
  focus = 'where',
  category,
  onCategory,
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
            <Text variant="title">
              {focus === 'when' ? 'When' : focus === 'what' ? 'What kind of place' : 'Where'}
            </Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text variant="heading" color={Colors.inkMuted}>
                ✕
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {focus === 'what' && (
              <View style={styles.section}>
                <Text variant="eyebrow" color={Colors.inkFaint}>
                  What kind of place
                </Text>
                <View style={styles.pills}>
                  <Pill
                    label="Any kind"
                    selected={category === null}
                    onPress={() => onCategory(null)}
                  />
                  {CATEGORIES.map((value) => (
                    <Pill
                      key={value}
                      label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                      selected={category === value}
                      onPress={() => onCategory(value)}
                    />
                  ))}
                </View>
              </View>
            )}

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

            {focus !== 'what' && (
              <View style={styles.section}>
                <Text variant="eyebrow" color={Colors.inkFaint}>
                  What kind of place
                </Text>
                <View style={styles.pills}>
                  <Pill
                    label="Any kind"
                    selected={category === null}
                    onPress={() => onCategory(null)}
                  />
                  {CATEGORIES.map((value) => (
                    <Pill
                      key={value}
                      label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                      selected={category === value}
                      onPress={() => onCategory(value)}
                    />
                  ))}
                </View>
              </View>
            )}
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
