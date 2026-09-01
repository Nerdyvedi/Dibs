import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, ScrollView, StyleSheet, View } from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { CATEGORY_LABELS, CATEGORY_EMOJI, SPACES } from '@/data/mock';
import { useFavourites } from '@/state/favourites';
import type { SpaceCategory } from '@/types';

type Filter = SpaceCategory | 'all';

const FILTERS: Filter[] = ['all', 'cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];

export default function FindASpaceScreen() {
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const [filter, setFilter] = useState<Filter>('all');

  const spaces = useMemo(
    () => (filter === 'all' ? SPACES : SPACES.filter((space) => space.category === filter)),
    [filter],
  );

  return (
    <Screen>
      <FlatList
        data={spaces}
        keyExtractor={(space) => space.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display">Find your perfect space ✦</Text>
            <Text variant="caption" style={styles.subtitle}>
              Browse {SPACES.length} spaces available in {SPACES[0].city} this month
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.filters}>
              {FILTERS.map((value) => (
                <Pill
                  key={value}
                  label={
                    value === 'all'
                      ? 'All'
                      : `${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`
                  }
                  selected={filter === value}
                  onPress={() => setFilter(value)}
                />
              ))}
            </ScrollView>
          </View>
        }
        renderItem={({ item }) => (
          <SpaceCard
            space={item}
            favourited={isFavourite(item.id)}
            onPress={() => router.push(`/space/${item.id}`)}
            onToggleFavourite={() => toggleFavourite(item.id)}
          />
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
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
});
