import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { ArtLotCard } from '@/components/art-lot-card';
import { Art, ArtMaxWidth, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { DEMO_LOTS } from '@/data/demo-lots';
import { PROFILE } from '@/data/mock';
import { useGridColumns, useIsWide } from '@/hooks/use-breakpoint';
import { useListClock, useLots } from '@/hooks/use-lots';
import { lotStatus } from '@/types';

/**
 * The four promises under the hero.
 *
 * The mockup's set was "Live & Timed Auctions, Verified Artists, Secure
 * Payments, Safe, Tracked Delivery". Three of those describe a product
 * that holds money, checks identity and ships boxes, and this one does
 * none of them — printing them on the homepage would be a claim a buyer
 * could reasonably rely on and we could not honour.
 *
 * What is left is what is actually true, and the honest version happens
 * to be the stronger pitch for an artist: no commission is a real
 * differentiator, "secure payments" is table stakes everybody claims.
 */
const PROMISES: { title: string; body: string }[] = [
  { title: 'Timed auctions', body: 'Every lot closes on a deadline.' },
  { title: 'Anti-sniping', body: 'A late bid extends the clock.' },
  { title: 'No commission', body: 'The artist keeps the whole sale.' },
  { title: 'Paid directly', body: 'Buyer and artist settle between them.' },
];

/**
 * Artful's front page.
 *
 * A hero that says what the place is, the four things that are true
 * about it, and then the work — which is the only reason anybody is
 * here. The grid is deliberately the largest thing on the page.
 */
export default function ArtfulHome() {
  const router = useRouter();
  const columns = useGridColumns();
  const isWide = useIsWide();
  const now = useListClock();

  const { data: lots, loading, error } = useLots(PROFILE.city);
  const real = lots.filter((lot) => lotStatus(lot, now) === 'open');

  // Examples only when there is nothing real. The moment one artist
  // lists something, the invented ones get out of the way — a real lot
  // sitting among four fakes is worse than an empty page.
  const showingExamples = !loading && real.length === 0;
  const live = showingExamples ? DEMO_LOTS : real;

  /**
   * Pad the last row out to a full one.
   *
   * FlatList stretches whatever is in a row to fill it, so a row with a
   * single card left over renders that card at the full width of the
   * grid — three neat portraits and then one enormous one. The padding
   * is inert and unreachable: nulls render as empty flex boxes.
   */
  const remainder = columns > 1 ? live.length % columns : 0;
  const cells: (typeof live[number] | null)[] =
    remainder === 0 ? live : [...live, ...Array(columns - remainder).fill(null)];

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
          <View>
            <View style={[styles.hero, !isWide && styles.heroNarrow]}>
              <RNText style={[styles.heroTitle, !isWide && styles.heroTitleNarrow]}>
                A Curated Auction House{'\n'}for Contemporary Art
              </RNText>
              <RNText style={styles.heroBody}>
                Discover original art from independent artists and bid to own what you love.
              </RNText>

              <View style={styles.heroButtons}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/auctions')}
                  style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
                  <RNText style={styles.primaryLabel}>Explore Auctions →</RNText>
                </Pressable>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push('/sell')}
                  style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
                  <RNText style={styles.secondaryLabel}>Sell Your Art</RNText>
                </Pressable>
              </View>
            </View>

            <View style={[styles.promises, !isWide && styles.promisesNarrow]}>
              {PROMISES.map((promise) => (
                <View key={promise.title} style={styles.promise}>
                  <RNText style={styles.promiseTitle}>{promise.title}</RNText>
                  <RNText style={styles.promiseBody}>{promise.body}</RNText>
                </View>
              ))}
            </View>

            {showingExamples ? (
              <View style={styles.notice}>
                <RNText style={styles.noticeTitle}>These four are examples</RNText>
                <RNText style={styles.noticeBody}>
                  Nothing is really for sale yet. They are here so the page can be seen the way
                  it will look once artists start listing — the names, prices and bids are
                  invented, and you cannot bid on them.
                </RNText>
              </View>
            ) : null}

            <View style={styles.sectionHead}>
              <RNText style={styles.sectionTitle}>Live Auctions</RNText>
              {live.length > 0 ? (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={8}
                  onPress={() => router.push('/auctions')}>
                  <RNText style={styles.viewAll}>View All →</RNText>
                </Pressable>
              ) : null}
            </View>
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
              <RNText style={[styles.emptyText, error ? styles.errorText : null]}>
                {error ?? 'Nothing is taking bids right now. The next lot could be yours.'}
              </RNText>
            )}
          </View>
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: Art.background,
  },
  content: {
    width: '100%',
    maxWidth: ArtMaxWidth,
    alignSelf: 'center',
    paddingHorizontal: ArtSpacing.xl,
    paddingBottom: ArtSpacing.xxxxl,
  },
  hero: {
    paddingTop: ArtSpacing.xxxxl,
    paddingBottom: ArtSpacing.xxl,
    gap: ArtSpacing.lg,
  },
  heroNarrow: {
    paddingTop: ArtSpacing.xxl,
  },
  heroTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 54,
    lineHeight: 62,
    letterSpacing: -1,
    color: Art.ink,
  },
  heroTitleNarrow: {
    fontSize: 34,
    lineHeight: 41,
  },
  heroBody: {
    fontFamily: Fonts.body,
    fontSize: 17,
    lineHeight: 26,
    color: Art.inkMuted,
    maxWidth: 460,
  },
  heroButtons: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ArtSpacing.md,
    marginTop: ArtSpacing.sm,
  },
  primary: {
    paddingVertical: 14,
    paddingHorizontal: ArtSpacing.xl,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  primaryLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: Art.onInk,
  },
  secondary: {
    paddingVertical: 14,
    paddingHorizontal: ArtSpacing.xl,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.surface,
    borderWidth: 1,
    borderColor: Art.lineStrong,
  },
  secondaryLabel: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: Art.ink,
  },
  pressed: {
    opacity: 0.85,
  },
  promises: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: ArtSpacing.xl,
    paddingVertical: ArtSpacing.xl,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Art.line,
  },
  promisesNarrow: {
    gap: ArtSpacing.lg,
  },
  promise: {
    flexGrow: 1,
    flexBasis: 180,
    gap: 2,
  },
  promiseTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Art.ink,
  },
  promiseBody: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Art.inkMuted,
  },
  notice: {
    marginTop: ArtSpacing.xl,
    padding: ArtSpacing.lg,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surfaceMuted,
    gap: 4,
  },
  noticeTitle: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 14,
    color: Art.ink,
  },
  noticeBody: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 20,
    color: Art.inkMuted,
    maxWidth: 640,
  },
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    paddingTop: ArtSpacing.xxl,
    paddingBottom: ArtSpacing.lg,
  },
  sectionTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 26,
    color: Art.ink,
  },
  viewAll: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    color: Art.inkMuted,
  },
  separator: {
    height: ArtSpacing.xl,
  },
  row: {
    gap: ArtSpacing.xl,
  },
  gridItem: {
    flex: 1,
  },
  empty: {
    paddingVertical: ArtSpacing.xxxl,
    alignItems: 'center',
  },
  emptyText: {
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Art.inkMuted,
  },
  errorText: {
    color: Art.live,
  },
});
