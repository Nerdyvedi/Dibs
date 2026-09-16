import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { CATEGORY_LABELS } from '@/data/mock';
import { TIME_SLOT_LABELS, WEEKDAY_LABELS } from '@/lib/availability';
import type { SearchFacet } from '@/components/filter-sheet';
import type { SpaceCategory, TimeSlot, Weekday } from '@/types';

type SearchBarProps = {
  neighbourhood: string | null;
  days: Weekday[];
  slots: TimeSlot[];
  category: SpaceCategory | null;
  onOpen: (facet: SearchFacet) => void;
};

/** "Fri, Sat · Evenings", or nothing chosen. */
function describeWhen(days: Weekday[], slots: TimeSlot[]): string | null {
  const dayPart = days.length > 0 ? days.map((day) => WEEKDAY_LABELS[day]).join(', ') : '';
  const slotPart = slots.length > 0 ? slots.map((slot) => TIME_SLOT_LABELS[slot]).join(', ') : '';

  if (!dayPart && !slotPart) return null;
  return [dayPart, slotPart].filter(Boolean).join(' · ');
}

/**
 * The three questions an organizer arrives with: where, when, and what kind of
 * place. Each segment shows its current answer and opens the sheet on itself.
 *
 * This replaced a row of category chips and a Filters button. Chips answered
 * only one of the three questions while taking the most prominent row on the
 * screen, and the other two sat behind a button most people never pressed.
 */
export function SearchBar({
  neighbourhood,
  days,
  slots,
  category,
  onOpen,
}: SearchBarProps) {
  const when = describeWhen(days, slots);

  return (
    <View style={styles.bar}>
      <Segment
        label="Where"
        value={neighbourhood}
        placeholder="Anywhere"
        onPress={() => onOpen('where')}
      />
      <View style={styles.divider} />
      <Segment label="When" value={when} placeholder="Any time" onPress={() => onOpen('when')} />
      <View style={styles.divider} />
      <Segment
        label="What"
        value={category ? CATEGORY_LABELS[category] : null}
        placeholder="Any kind"
        onPress={() => onOpen('what')}
      />
    </View>
  );
}

function Segment({
  label,
  value,
  placeholder,
  onPress,
}: {
  label: string;
  value: string | null;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value ?? placeholder}`}
      onPress={onPress}
      style={({ pressed }) => [styles.segment, pressed && styles.pressed]}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <Text
        variant="label"
        color={value ? Colors.ink : Colors.inkMuted}
        numberOfLines={1}
        style={styles.value}>
        {value ?? placeholder}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'stretch',
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    ...hardShadow(3),
  },
  segment: {
    flex: 1,
    gap: 1,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
  },
  pressed: {
    backgroundColor: Colors.brandSoft,
  },
  divider: {
    width: 1,
    backgroundColor: '#E5DED4',
  },
  value: {
    fontSize: 13,
  },
});
