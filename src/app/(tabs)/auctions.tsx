import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { LotCard } from '@/components/lot-card';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useListClock, useLots } from '@/hooks/use-lots';
import { lotStatus } from '@/types';

/**
 * Work currently up for auction.
 *
 * Open lots first, closing soonest at the top, with finished ones kept
 * underneath rather than hidden. A sale is the most persuasive thing on
 * this screen — an artist deciding whether to list wants to see that
 * things here actually sell, and clearing the results away the moment
 * they happen leaves the page looking like nothing ever does.
 */
export default function AuctionsScreen() {
  const router = useRouter();
  const columns = useGridColumns();
  const { data: lots, loading, error } = useLots(PROFILE.city);

  const now = useListClock();
  const open = lots.filter((lot) => lotStatus(lot, now) === 'open');
  const closed = lots.filter((lot) => lotStatus(lot, now) !== 'open').reverse();
  const ordered = [...open, ...closed];

  return (
    <Screen>
      <FlatList
        data={ordered}
        keyExtractor={(lot) => lot.id}
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display">Up for auction ✦</Text>
            <Text variant="caption" style={styles.subtitle}>
              {loading
                ? 'Looking for work…'
                : open.length > 0
                  ? `${open.length} piece${open.length === 1 ? '' : 's'} taking bids right now`
                  : 'Nothing taking bids at the moment.'}
            </Text>
            <Button
              label="Sell your work"
              variant="secondary"
              style={styles.sell}
              onPress={() => router.push('/sell')}
            />
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            <LotCard lot={item} onPress={() => router.push(`/lot/${item.id}`)} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="body" color={error ? Colors.accent : Colors.inkMuted}>
                {error ?? 'No work up yet. If you make things, yours could be the first.'}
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
  sell: {
    marginTop: Spacing.lg,
    alignSelf: 'flex-start',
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
