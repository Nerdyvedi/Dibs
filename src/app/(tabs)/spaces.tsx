import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import { firebaseTarget } from '@/lib/firebase';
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

  const { data: spaces, loading, error, fromCache } = useSpaces(PROFILE.city);

  // An empty result served from cache means the backend is unreachable, not
  // that the city has no spaces. Saying "nothing here" would be a lie.
  const offline = fromCache && spaces.length === 0;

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
            <Text variant="display">Spaces in {PROFILE.city} ✦</Text>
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
                  : `${spaces.length} place${spaces.length === 1 ? '' : 's'} that lend their space`}
            </Text>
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
