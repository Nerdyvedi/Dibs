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

import { FilterSheet, type SearchFacet } from '@/components/filter-sheet';
import { SearchBar } from '@/components/search-bar';
import { Card } from '@/components/ui/card';
import { SpaceCard } from '@/components/space-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import { firebaseTarget } from '@/lib/firebase';
import { matchesAvailability } from '@/lib/availability';
import { useFavourites } from '@/state/favourites';
import type { SpaceCategory, TimeSlot, Weekday } from '@/types';

export default function FindASpaceScreen() {
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const columns = useGridColumns();

  const [category, setCategory] = useState<SpaceCategory | null>(null);
  const [neighbourhood, setNeighbourhood] = useState<string | null>(null);
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [facet, setFacet] = useState<SearchFacet>('where');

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
        if (category && space.category !== category) return false;
        if (neighbourhood && space.neighbourhood !== neighbourhood) return false;
        return matchesAvailability(space.availability, days, slots);
      }),
    [allSpaces, category, neighbourhood, days, slots],
  );

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  const hasSearch =
    Boolean(category) || Boolean(neighbourhood) || days.length > 0 || slots.length > 0;

  function clearFilters() {
    setCategory(null);
    setNeighbourhood(null);
    setDays([]);
    setSlots([]);
  }

  function openSearch(next: SearchFacet) {
    setFacet(next);
    setFiltersOpen(true);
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
            <Text variant="display">Got an event? We’ve got the space. ✦</Text>

            {/*
              The count used to live here — "9 places in Philadelphia that lend
              their space" — and stopped earning its line once the heading said
              we have the space. The two states worth keeping are the ones that
              are not decoration: that we are still looking, and that what you
              are seeing came from a cache rather than from Firestore. An empty
              list served from cache would otherwise read as "no venues here",
              which is a lie about the city rather than about the connection.
            */}
            {(loading || offline) && (
              <Text variant="caption" style={styles.subtitle}>
                {loading
                  ? `Looking for places in ${PROFILE.city}…`
                  : 'Offline — showing cached data'}
              </Text>
            )}

            <View style={styles.search}>
              <SearchBar
                neighbourhood={neighbourhood}
                days={days}
                slots={slots}
                category={category}
                onOpen={openSearch}
              />
            </View>

            {hasSearch && (
              <Pressable
                accessibilityRole="button"
                onPress={clearFilters}
                hitSlop={8}
                style={styles.clear}>
                <Text variant="label" color={Colors.eyebrow}>
                  Clear search
                </Text>
              </Pressable>
            )}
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
        ListFooterComponent={
          <View style={styles.footer}>
            {/*
              The Airbnb slot. Venue supply on a campus is not only cafés —
              a student with a big living room or a house with a yard is the
              same kind of supply, and they are in this audience. "Offer your
              space" rather than "become a host" because you do not need to be
              a business, which is the assumption that stops them.
            */}
            <Card style={styles.offerCard} onPress={() => router.push('/list-your-space')}>
              <Text variant="eyebrow" color={Colors.inkMuted}>
                Got somewhere?
              </Text>
              <Text variant="title" style={styles.offerTitle}>
                Offer your space ✦
              </Text>
              <Text variant="body" color={Colors.inkMuted}>
                A café, a gallery, a backyard, your living room — organizers are looking for
                somewhere to gather.
              </Text>
            </Card>

            {/* Quiet, deliberately: events are the output here, not the product. */}
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push('/events')}
              hitSlop={8}
              style={styles.eventsLink}>
              <Text variant="label" color={Colors.eyebrow}>
                See what’s on →
              </Text>
            </Pressable>
          </View>
        }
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

      <FilterSheet
        visible={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        focus={facet}
        category={category}
        onCategory={setCategory}
        neighbourhoods={neighbourhoods}
        neighbourhood={neighbourhood}
        onNeighbourhood={setNeighbourhood}
        days={days}
        onToggleDay={(day) => setDays((current) => toggle(current, day))}
        slots={slots}
        onToggleSlot={(slot) => setSlots((current) => toggle(current, slot))}
        resultCount={spaces.length}
        onClear={clearFilters}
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
  // The caption used to provide this gap; it is only sometimes there now, so
  // the search bar carries its own spacing rather than sitting flush against
  // the heading whenever the page has finished loading.
  search: {
    marginTop: Spacing.lg,
  },
  clear: {
    alignSelf: 'flex-start',
    paddingTop: Spacing.md,
  },
  footer: {
    paddingTop: Spacing.xxl,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  offerCard: {
    backgroundColor: Colors.brandSoft,
    gap: Spacing.xs,
  },
  offerTitle: {
    marginTop: Spacing.xs,
  },
  eventsLink: {
    alignSelf: 'center',
    padding: Spacing.sm,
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
