import { useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { CATEGORY_LABELS, PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import { firebaseTarget } from '@/lib/firebase';
import { matchesSearch } from '@/lib/space-search';
import { useFavourites } from '@/state/favourites';

/**
 * Every space, unfiltered.
 *
 * The home page's job is to start the planning flow, which narrows for you.
 * This is the other kind of visitor: someone who would rather scroll a list
 * than answer questions, and someone who wants to see how much is actually on
 * here before trusting it with an event.
 */
export default function BrowseSpacesScreen() {
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const columns = useGridColumns();

  const { data: allSpaces, loading, error, fromCache } = useSpaces(PROFILE.city);

  // What someone typed into the homepage search, carried over in the URL so
  // the results can be shared and survive a reload.
  const { q } = useLocalSearchParams<{ q?: string }>();
  const query = (typeof q === 'string' ? q : '').trim();
  const spaces = useMemo(
    () => allSpaces.filter((space) => matchesSearch(space, query, CATEGORY_LABELS)),
    [allSpaces, query],
  );

  // An empty result served from cache means the backend is unreachable, not
  // that the city has no spaces. Saying "nothing here" would be a lie.
  const offline = fromCache && allSpaces.length === 0;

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
            <Text variant="display">
              {query ? `“${query}” in ${PROFILE.city}` : `Spaces in ${PROFILE.city} ✦`}
            </Text>
            {/*
              The count earns its line here in a way it did not on the home
              page: this screen is the answer to "how much is on here", and a
              number answers that faster than a grid does.
            */}
            <Text variant="caption" style={styles.subtitle}>
              {loading
                ? `Looking for places in ${PROFILE.city}…`
                : offline
                  ? 'Offline — showing cached data'
                  : query
                    ? `${spaces.length} of ${allSpaces.length} places match`
                    : `${spaces.length} place${spaces.length === 1 ? '' : 's'} that lend their space`}
            </Text>
            {query ? (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.setParams({ q: undefined })}
                hitSlop={8}
                style={styles.clear}>
                <Text variant="label" color={Colors.eyebrow}>
                  Show all spaces
                </Text>
              </Pressable>
            ) : null}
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
              <Text variant="body" color={error ? Colors.eyebrow : Colors.inkMuted}>
                {error ??
                  (query && allSpaces.length > 0
                    ? `Nothing matches “${query}” yet. Try fewer words, or browse everything.`
                    : offline
                    ? `Can’t reach Firestore, so this is showing cached data.\n\nThis bundle is targeting ${firebaseTarget()} — it must match the database in the Firebase console. Rebuild after changing .env.local.`
                    : `No spaces in ${PROFILE.city} yet. Run npm run seed to load the starter listings.`)}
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
  clear: {
    alignSelf: 'flex-start',
    marginTop: Spacing.sm,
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
