import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { CATEGORY_EMOJI, CATEGORY_LABELS, PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import { firebaseTarget } from '@/lib/firebase';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  matchesAvailability,
} from '@/lib/availability';
import { useFavourites } from '@/state/favourites';
import type { SpaceCategory, TimeSlot, Weekday } from '@/types';

type CategoryFilter = SpaceCategory | 'all';

const CATEGORY_FILTERS: CategoryFilter[] = [
  'all',
  'cafe',
  'gallery',
  'shop',
  'studio',
  'lobby',
  'backyard',
];

export default function FindASpaceScreen() {
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const columns = useGridColumns();

  const [category, setCategory] = useState<CategoryFilter>('all');
  const [neighbourhood, setNeighbourhood] = useState<string | null>(null);
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);

  const { data: allSpaces, loading, error, fromCache } = useSpaces(PROFILE.city);

  // An empty result served from cache means the backend is unreachable, not
  // that the city has no spaces. Saying "nothing here" would be a lie.
  const offline = fromCache && allSpaces.length === 0;

  // Neighbourhoods come from the listings that exist rather than a fixed list,
  // so the filter never offers an area with nothing in it.
  const neighbourhoods = useMemo(
    () => [...new Set(allSpaces.map((space) => space.neighbourhood))].sort(),
    [allSpaces],
  );

  const spaces = useMemo(
    () =>
      allSpaces.filter((space) => {
        if (category !== 'all' && space.category !== category) return false;
        if (neighbourhood && space.neighbourhood !== neighbourhood) return false;
        return matchesAvailability(space.availability, days, slots);
      }),
    [allSpaces, category, neighbourhood, days, slots],
  );

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  const hasFilters =
    category !== 'all' || neighbourhood !== null || days.length > 0 || slots.length > 0;

  function clearFilters() {
    setCategory('all');
    setNeighbourhood(null);
    setDays([]);
    setSlots([]);
  }

  return (
    <Screen>
      <FlatList
        data={spaces}
        keyExtractor={(space) => space.id}
        // FlatList caches cell layout per column count, so it needs a new key
        // when the window crosses a breakpoint.
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display">Find your perfect space ✦</Text>
            <Text variant="caption" style={styles.subtitle}>
              {loading
                ? `Loading spaces in ${PROFILE.city}…`
                : offline
                  ? 'Offline — showing cached data'
                : `${spaces.length} of ${allSpaces.length} space${allSpaces.length === 1 ? '' : 's'} in ${PROFILE.city}`}
            </Text>

            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}>
              {CATEGORY_FILTERS.map((value) => (
                <Pill
                  key={value}
                  label={
                    value === 'all' ? 'All' : `${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`
                  }
                  selected={category === value}
                  onPress={() => setCategory(value)}
                />
              ))}
            </ScrollView>

            {neighbourhoods.length > 1 && (
              <>
                <Text variant="eyebrow" color={Colors.inkFaint} style={styles.filterLabel}>
                  Where
                </Text>
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.filters}>
                  <Pill
                    label="Anywhere"
                    selected={neighbourhood === null}
                    onPress={() => setNeighbourhood(null)}
                  />
                  {neighbourhoods.map((area) => (
                    <Pill
                      key={area}
                      label={area}
                      selected={neighbourhood === area}
                      onPress={() => setNeighbourhood(area)}
                    />
                  ))}
                </ScrollView>
              </>
            )}

            <View style={styles.labelRow}>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                On these days
              </Text>
              {hasFilters && (
                <Pressable accessibilityRole="button" onPress={clearFilters} hitSlop={8}>
                  <Text variant="label" color={Colors.eyebrow}>
                    Clear filters
                  </Text>
                </Pressable>
              )}
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}>
              {WEEKDAYS.map((day) => (
                <Pill
                  key={day}
                  label={WEEKDAY_LABELS[day]}
                  selected={days.includes(day)}
                  onPress={() => setDays((current) => toggle(current, day))}
                />
              ))}
            </ScrollView>

            <Text variant="eyebrow" color={Colors.inkFaint} style={styles.filterLabel}>
              At these times
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}>
              {TIME_SLOTS.map((slot) => (
                <Pill
                  key={slot}
                  label={TIME_SLOT_LABELS[slot]}
                  selected={slots.includes(slot)}
                  onPress={() => setSlots((current) => toggle(current, slot))}
                />
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            <SpaceCard
              space={item}
              favourited={isFavourite(item.id)}
              onPress={() => router.push(`/space/${item.id}`)}
              onToggleFavourite={() => toggleFavourite(item.id)}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="body" color={error ? Colors.accent : Colors.inkMuted}>
                {error ??
                  (offline
                    ? `Can’t reach Firestore, so this is showing cached data.\n\nThis bundle is targeting ${firebaseTarget()} — it must match the database in the Firebase console. Rebuild after changing .env.local.`
                    : allSpaces.length === 0
                      ? `No spaces in ${PROFILE.city} yet. Run npm run seed to load the starter listings.`
                      : 'Nothing matches those filters — try widening them.')}
              </Text>
            )}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  filters: {
    gap: Spacing.sm,
    paddingTop: Spacing.sm,
    paddingRight: Spacing.lg,
  },
  filterLabel: {
    marginTop: Spacing.lg,
  },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: Spacing.lg,
  },
  separator: {
    height: Spacing.lg,
  },
  row: {
    gap: Spacing.lg,
  },
  gridItem: {
    flex: 1,
  },
  empty: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
});
