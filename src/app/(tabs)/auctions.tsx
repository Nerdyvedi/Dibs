import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, Text as RNText, View } from 'react-native';

import { ArtLotCard } from '@/components/art-lot-card';
import { Art, ArtMaxWidth, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { DEMO_LOTS } from '@/data/demo-lots';
import { PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useListClock, useLots } from '@/hooks/use-lots';
import { lotStatus } from '@/types';

/**
 * Everything taking bids, closing soonest first.
 *
 * Finished lots stay underneath rather than disappearing. A sale is the
 * most persuasive thing on this page — an artist deciding whether to
 * list wants evidence that work here actually sells, and clearing the
 * results away the moment they happen leaves the place looking like
 * nothing ever does.
 */
export default function EndingSoonScreen() {
  const router = useRouter();
  const columns = useGridColumns();
  const now = useListClock();

  const { data: lots, loading, error } = useLots(PROFILE.city);

  const real = lots.filter((lot) => lotStatus(lot, now) === 'open');
  const closed = lots.filter((lot) => lotStatus(lot, now) !== 'open').reverse();
  const showingExamples = !loading && lots.length === 0;

  const ordered = showingExamples ? DEMO_LOTS : [...real, ...closed];

  // See artful-home: FlatList stretches a lone leftover card across the
  // whole row unless the last row is padded out.
  const remainder = columns > 1 ? ordered.length % columns : 0;
  const cells: (typeof ordered[number] | null)[] =
    remainder === 0 ? ordered : [...ordered, ...Array(columns - remainder).fill(null)];

  return (
    <View style={styles.page}>
      <FlatList
        data={cells}
        keyExtractor={(lot, index) => lot?.id ?? `spacer-${index}`}
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <RNText style={styles.title}>Ending Soon</RNText>
            <RNText style={styles.subtitle}>
              {loading
                ? 'Looking for work…'
                : showingExamples
                  ? 'Example listings — nothing here is really for sale yet, and you cannot bid on them.'
                  : `${real.length} ${real.length === 1 ? 'lot' : 'lots'} taking bids`}
            </RNText>
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            {item ? (
              <ArtLotCard lot={item} onPress={() => router.push(`/lot/${item.id}`)} />
            ) : null}
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Art.ink} />
            ) : (
              <RNText style={[styles.subtitle, error ? styles.error : null]}>
                {error ?? 'Nothing is taking bids right now.'}
              </RNText>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Art.background },
  content: {
    width: '100%',
    maxWidth: ArtMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: ArtSpacing.xl,
    paddingBottom: ArtSpacing.xxxxl,
  },
  header: { paddingTop: ArtSpacing.xxl, paddingBottom: ArtSpacing.xl, gap: ArtSpacing.sm },
  title: { fontFamily: Fonts.displayBold, fontSize: 36, color: Art.ink },
  subtitle: { fontFamily: Fonts.body, fontSize: 14, lineHeight: 22, color: Art.inkMuted, maxWidth: 620 },
  error: { color: Art.live },
  separator: { height: ArtSpacing.xl },
  row: { gap: ArtSpacing.xl },
  gridItem: { flex: 1 },
  empty: { paddingVertical: ArtSpacing.xxxl, alignItems: 'center' },
});
