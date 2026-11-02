import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View } from 'react-native';

import { Art, ArtMaxWidth, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { BidGate } from '@/components/bid-gate';
import { demoPalette, isDemoLot } from '@/data/demo-lots';
import { useBidder } from '@/hooks/use-bidder';
import { useBids, useNow } from '@/hooks/use-lots';
import { useIsWide } from '@/hooks/use-breakpoint';
import { formatRemaining } from '@/lib/countdown';
import { BidRejected, placeBid } from '@/lib/lots';
import { formatCents, parseDollarsToCents } from '@/lib/money';
import { useAuth } from '@/state/auth';
import { SNIPE_WINDOW_MINUTES, biddingOpen, lotStatus, minimumBidCents, type Lot } from '@/types';

type Tab = 'work' | 'artist' | 'history';

/**
 * One lot, in the Artful style.
 *
 * Two columns on a wide screen — the work on the left at whatever shape
 * it actually is, everything you need to bid on the right, reachable
 * without scrolling. On a phone they stack, image first.
 */
export function ArtfulLot({ lot }: { lot: Lot }) {
  const router = useRouter();
  const isWide = useIsWide();
  const { user, signInWithGoogle } = useAuth();
  const now = useNow(lot.endsAt);
  const { data: bids } = useBids(isDemoLot(lot) ? undefined : lot.id);
  const { data: application } = useBidder(user?.uid);

  // Approved bidders get the box; everyone else gets the reason why
  // not. Demo lots show the box so the design can be seen, and refuse
  // the bid itself.
  const mayBid = isDemoLot(lot) || application?.status === 'approved';

  const status = lotStatus(lot, now);
  // Approval and the clock, not just the clock: a listing still in the
  // review queue has a future deadline and must not take bids.
  const open = biddingOpen(lot, now);
  const minimum = minimumBidCents(lot);
  const demo = isDemoLot(lot);
  const palette = demoPalette(lot);
  const mine = user?.uid === lot.artistId;
  const leading = user != null && lot.highestBidderId === user.uid;

  const [tab, setTab] = useState<Tab>('work');
  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  async function onBid() {
    setProblem(null);

    if (demo) {
      setProblem('This is an example listing, so there is nothing to bid on.');
      return;
    }

    const cents = parseDollarsToCents(amount);
    if (cents == null) {
      setProblem('Enter an amount, like 1300.');
      return;
    }
    if (cents < minimum) {
      setProblem(`Bids have to be at least ${formatCents(minimum)}.`);
      return;
    }

    setBusy(true);
    try {
      const account = user ?? (await signInWithGoogle());
      await placeBid(lot, { uid: account.uid, name: account.displayName?.trim() || 'Someone' }, cents);
      setAmount('');
    } catch (caught) {
      console.error('[lot] bid failed', caught);
      setProblem(
        caught instanceof BidRejected
          ? caught.message
          : 'That bid didn’t go through. Somebody may have just bid — try again.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={styles.crumbs}>
        <Pressable accessibilityRole="button" hitSlop={6} onPress={() => router.push('/')}>
          <RNText style={styles.crumb}>Discover</RNText>
        </Pressable>
        <RNText style={styles.crumbSep}>›</RNText>
        <RNText style={styles.crumbCurrent}>{lot.title}</RNText>
      </View>

      <View style={[styles.columns, !isWide && styles.columnsNarrow]}>
        <View style={styles.left}>
          <View style={styles.frame}>
            {lot.photos[0] ? (
              <Image
                source={{ uri: lot.photos[0] }}
                style={styles.photo}
                contentFit="contain"
                transition={200}
                accessibilityIgnoresInvertColors
              />
            ) : palette ? (
              <View style={styles.swatch} accessibilityLabel="Example artwork">
                <View style={[styles.swatchHalf, { backgroundColor: palette[0] }]} />
                <View style={[styles.swatchHalf, { backgroundColor: palette[1] }]} />
              </View>
            ) : (
              <RNText style={styles.placeholder}>🖼️</RNText>
            )}
          </View>

          <View style={styles.tabs}>
            {([
              ['work', 'About the Work'],
              ['artist', 'The Artist'],
              ['history', 'Bid History'],
            ] as [Tab, string][]).map(([key, label]) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityState={{ selected: tab === key }}
                hitSlop={6}
                onPress={() => setTab(key)}
                style={[styles.tab, tab === key && styles.tabActive]}>
                <RNText style={[styles.tabLabel, tab === key && styles.tabLabelActive]}>
                  {label}
                </RNText>
              </Pressable>
            ))}
          </View>

          {tab === 'work' ? (
            <View style={styles.panel}>
              {lot.description ? (
                <RNText style={styles.body}>{lot.description}</RNText>
              ) : (
                <RNText style={styles.muted}>The artist hasn’t written about this one yet.</RNText>
              )}

              <View style={styles.specs}>
                <Spec label="Medium" value={lot.medium || '—'} />
                <Spec label="Dimensions" value={lot.dimensions || '—'} />
              </View>
            </View>
          ) : null}

          {tab === 'artist' ? (
            <View style={styles.panel}>
              <RNText style={styles.body}>{lot.artistName}</RNText>
              <RNText style={styles.muted}>
                Artist pages aren’t built yet — this is where their other work and their story
                will be.
              </RNText>
            </View>
          ) : null}

          {tab === 'history' ? (
            <View style={styles.panel}>
              {demo ? (
                <RNText style={styles.muted}>
                  The {lot.bidCount} bids on this example are invented, so there is no history to
                  show.
                </RNText>
              ) : bids.length === 0 ? (
                <RNText style={styles.muted}>No bids yet. Yours would be the first.</RNText>
              ) : (
                bids.map((bid) => (
                  <View key={bid.id} style={styles.bidRow}>
                    <RNText style={styles.body}>{bid.bidderName}</RNText>
                    <RNText style={styles.bidAmount}>{formatCents(bid.amountCents)}</RNText>
                  </View>
                ))
              )}
            </View>
          ) : null}
        </View>

        <View style={styles.right}>
          {lot.state === 'pending' ? (
            <View style={[styles.liveTag, styles.endedTag]}>
              <RNText style={[styles.liveLabel, styles.endedLabel]}>IN REVIEW</RNText>
            </View>
          ) : open ? (
            <View style={styles.liveTag}>
              <View style={styles.liveDot} />
              <RNText style={styles.liveLabel}>LIVE AUCTION</RNText>
            </View>
          ) : (
            <View style={[styles.liveTag, styles.endedTag]}>
              <RNText style={[styles.liveLabel, styles.endedLabel]}>
                {lot.state === 'sold'
                  ? 'SOLD'
                  : lot.state === 'awaitingPayment'
                    ? 'AWAITING PAYMENT'
                    : lot.state === 'rejected'
                      ? 'NOT LISTED'
                      : status === 'reserveNotMet'
                        ? 'RESERVE NOT MET'
                        : 'ENDED'}
              </RNText>
            </View>
          )}

          <RNText style={styles.title}>{lot.title}</RNText>
          <RNText style={styles.artist}>{lot.artistName}</RNText>

          <RNText style={styles.meta}>
            {[lot.medium, lot.dimensions].filter(Boolean).join(' · ')}
          </RNText>

          {demo ? (
            <View style={styles.demoNote}>
              <RNText style={styles.demoNoteTitle}>Example listing</RNText>
              <RNText style={styles.demoNoteBody}>
                This work, its artist and its bids are invented, so the page can be seen
                populated. Nothing here is for sale.
              </RNText>
            </View>
          ) : null}

          <View style={styles.divider} />

          {open && lot.endsAt ? (
            <View style={styles.block}>
              <RNText style={styles.label}>Auction ends in</RNText>
              <RNText style={styles.countdown}>{formatRemaining(lot.endsAt, now)}</RNText>
            </View>
          ) : null}

          <View style={styles.block}>
            <RNText style={styles.label}>
              {lot.bidCount === 0 ? 'Starting bid' : 'Current bid'}
            </RNText>
            <View style={styles.priceRow}>
              <RNText style={styles.price}>
                {formatCents(lot.bidCount === 0 ? minimum : lot.highestCents)}
              </RNText>
              {lot.bidCount > 0 ? (
                <RNText style={styles.bidCount}>
                  {lot.bidCount} bid{lot.bidCount === 1 ? '' : 's'}
                </RNText>
              ) : null}
            </View>
          </View>

          {leading ? <RNText style={styles.leading}>You’re the highest bidder.</RNText> : null}

          {open && !mine && !mayBid ? (
            <BidGate application={application} signedIn={user != null} lotId={lot.id} />
          ) : null}

          {open && !mine && mayBid ? (
            <View style={styles.bidBox}>
              <RNText style={styles.label}>
                Your bid (minimum {formatCents(minimum)})
              </RNText>
              <View style={styles.inputRow}>
                <RNText style={styles.currency}>$</RNText>
                <TextInput
                  value={amount}
                  onChangeText={setAmount}
                  placeholder={String(Math.ceil(minimum / 100))}
                  placeholderTextColor={Art.inkFaint}
                  keyboardType="numeric"
                  inputMode="decimal"
                  returnKeyType="done"
                  onSubmitEditing={onBid}
                  editable={!busy}
                  style={styles.input}
                />
              </View>

              {problem ? <RNText style={styles.problem}>{problem}</RNText> : null}

              <Pressable
                accessibilityRole="button"
                onPress={busy ? undefined : onBid}
                style={({ pressed }) => [styles.placeBid, pressed && styles.pressed]}>
                <RNText style={styles.placeBidLabel}>{busy ? 'Placing…' : 'Place Bid'}</RNText>
              </Pressable>

              <View style={styles.snipeNote}>
                <RNText style={styles.snipeTitle}>Anti-sniping</RNText>
                <RNText style={styles.snipeBody}>
                  A bid in the last {SNIPE_WINDOW_MINUTES} minutes extends the auction by another{' '}
                  {SNIPE_WINDOW_MINUTES} minutes.
                </RNText>
              </View>

              <RNText style={styles.settle}>
                Artful takes no commission and never handles the money. If you win, you pay the
                artist directly and arrange collection with them.
              </RNText>
            </View>
          ) : null}

          {open && mine ? (
            <RNText style={styles.muted}>This is your lot. You can’t bid on your own work.</RNText>
          ) : null}

          {!open && status === 'sold' ? (
            <RNText style={styles.leading}>
              Sold to {lot.highestBidderName ?? 'the highest bidder'} for{' '}
              {formatCents(lot.highestCents)}.
            </RNText>
          ) : null}
        </View>
      </View>
    </ScrollView>
  );
}

function Spec({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.spec}>
      <RNText style={styles.specLabel}>{label}</RNText>
      <RNText style={styles.specValue}>{value}</RNText>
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
  crumbs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ArtSpacing.sm,
    paddingVertical: ArtSpacing.xl,
  },
  crumb: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },
  crumbSep: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkFaint },
  crumbCurrent: { fontFamily: Fonts.bodyMedium, fontSize: 13, color: Art.ink },

  columns: { flexDirection: 'row', gap: ArtSpacing.xxl, alignItems: 'flex-start' },
  columnsNarrow: { flexDirection: 'column', gap: ArtSpacing.xl },
  left: { flex: 3, gap: ArtSpacing.lg },
  right: { flex: 2, gap: ArtSpacing.sm },

  frame: {
    width: '100%',
    aspectRatio: 1.1,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    backgroundColor: Art.surfaceMuted,
  },
  photo: { width: '100%', height: '100%' },
  swatch: { width: '100%', height: '100%' },
  swatchHalf: { flex: 1 },
  placeholder: { fontSize: 56 },

  tabs: { flexDirection: 'row', gap: ArtSpacing.xl, borderBottomWidth: 1, borderBottomColor: Art.line },
  tab: { paddingBottom: ArtSpacing.md, borderBottomWidth: 2, borderBottomColor: 'transparent' },
  tabActive: { borderBottomColor: Art.ink },
  tabLabel: { fontFamily: Fonts.body, fontSize: 14, color: Art.inkMuted },
  tabLabelActive: { fontFamily: Fonts.bodySemiBold, color: Art.ink },

  panel: { gap: ArtSpacing.lg, paddingTop: ArtSpacing.sm },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 24, color: Art.ink },
  muted: { fontFamily: Fonts.body, fontSize: 14, lineHeight: 22, color: Art.inkMuted },

  specs: { borderTopWidth: 1, borderTopColor: Art.line },
  spec: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: ArtSpacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Art.line,
    gap: ArtSpacing.lg,
  },
  specLabel: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },
  specValue: { fontFamily: Fonts.bodyMedium, fontSize: 13, color: Art.ink },

  bidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: ArtSpacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Art.line,
  },
  bidAmount: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Art.ink },

  liveTag: {
    alignSelf: 'flex-start',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: ArtSpacing.sm,
    paddingVertical: 5,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.live,
  },
  endedTag: { backgroundColor: Art.surfaceMuted, borderWidth: 1, borderColor: Art.lineStrong },
  liveDot: { width: 5, height: 5, borderRadius: ArtRadii.pill, backgroundColor: Art.onInk },
  liveLabel: { fontFamily: Fonts.bodyBold, fontSize: 10, letterSpacing: 0.7, color: Art.onInk },
  endedLabel: { color: Art.inkMuted },

  title: { fontFamily: Fonts.displayBold, fontSize: 34, lineHeight: 41, color: Art.ink, marginTop: ArtSpacing.sm },
  artist: { fontFamily: Fonts.bodyMedium, fontSize: 15, color: Art.ink },
  meta: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },

  demoNote: {
    marginTop: ArtSpacing.md,
    padding: ArtSpacing.md,
    borderRadius: ArtRadii.sm,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surfaceMuted,
    gap: 2,
  },
  demoNoteTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 13, color: Art.ink },
  demoNoteBody: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.inkMuted },

  divider: { height: 1, backgroundColor: Art.line, marginVertical: ArtSpacing.lg },
  block: { gap: 2, marginBottom: ArtSpacing.lg },
  label: { fontFamily: Fonts.body, fontSize: 12, color: Art.inkMuted },
  countdown: { fontFamily: Fonts.bodySemiBold, fontSize: 24, color: Art.ink, letterSpacing: 0.5 },
  priceRow: { flexDirection: 'row', alignItems: 'baseline', gap: ArtSpacing.md },
  price: { fontFamily: Fonts.bodyBold, fontSize: 30, color: Art.ink },
  bidCount: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },
  leading: { fontFamily: Fonts.bodyMedium, fontSize: 14, color: Art.leading },

  bidBox: { gap: ArtSpacing.md },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ArtSpacing.sm,
    paddingHorizontal: ArtSpacing.md,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.surface,
  },
  currency: { fontFamily: Fonts.body, fontSize: 15, color: Art.inkMuted },
  input: {
    flex: 1,
    minHeight: 46,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Art.ink,
  },
  problem: { fontFamily: Fonts.body, fontSize: 13, color: Art.live },
  placeBid: {
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  pressed: { opacity: 0.85 },
  placeBidLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.onInk },

  snipeNote: {
    padding: ArtSpacing.md,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.outbidSoft,
    gap: 2,
  },
  snipeTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 12, color: Art.outbid },
  snipeBody: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.outbid },
  settle: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.inkMuted },
});
