import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { CATEGORY_EMOJI, CATEGORY_LABELS, PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import { useFavourites } from '@/state/favourites';
import type { SpaceCategory } from '@/types';

type Filter = SpaceCategory | 'all';

const FILTERS: Filter[] = ['all', 'cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];

export default function FindASpaceScreen() {
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const [filter, setFilter] = useState<Filter>('all');
  const columns = useGridColumns();

  const { data: allSpaces, loading, error } = useSpaces(PROFILE.city);

  const spaces = useMemo(
    () => (filter === 'all' ? allSpaces : allSpaces.filter((space) => space.category === filter)),
    [allSpaces, filter],
  );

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
                : `Browse ${allSpaces.length} space${allSpaces.length === 1 ? '' : 's'} available in ${PROFILE.city} this month`}
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}>
              {FILTERS.map((value) => (
                <Pill
                  key={value}
                  label={
                    value === 'all' ? 'All' : `${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`
                  }
                  selected={filter === value}
                  onPress={() => setFilter(value)}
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
                  (allSpaces.length === 0
                    ? `No spaces in ${PROFILE.city} yet. Run npm run seed to load the starter listings.`
                    : 'No spaces match that filter.')}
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
    paddingTop: Spacing.lg,
    paddingRight: Spacing.lg,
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
