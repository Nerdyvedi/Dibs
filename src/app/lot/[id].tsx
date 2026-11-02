import { Image } from 'expo-image';
import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Card, FactTile } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { useBids, useLot, useNow } from '@/hooks/use-lots';
import { formatRemaining } from '@/lib/countdown';
import { BidRejected, placeBid } from '@/lib/lots';
import { formatCents, parseDollarsToCents } from '@/lib/money';
import { useAuth } from '@/state/auth';
import { lotStatus, minimumBidCents, type Bid, type Lot } from '@/types';

export default function LotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { data: lot, loading, error } = useLot(id);
  const { data: bids } = useBids(id);

  if (loading) {
    return (
      <Screen>
        <View style={styles.centred}>
          <ActivityIndicator color={Colors.ink} />
        </View>
      </Screen>
    );
  }

  if (!lot) {
    return (
      <Screen>
        <View style={styles.centred}>
          <Text variant="body" color={Colors.inkMuted}>
            {error ?? 'This lot isn’t here any more.'}
          </Text>
        </View>
      </Screen>
    );
  }

  return <LotDetail lot={lot} bids={bids} />;
}

function LotDetail({ lot, bids }: { lot: Lot; bids: Bid[] }) {
  const { user, signInWithGoogle } = useAuth();
  const now = useNow(lot.endsAt);

  const status = lotStatus(lot, now);
  const open = status === 'open';
  const minimum = minimumBidCents(lot);
  const mine = user?.uid === lot.artistId;

  const [amount, setAmount] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);

  const leading = user != null && lot.highestBidderId === user.uid;

  async function onBid() {
    setProblem(null);
    const cents = parseDollarsToCents(amount);

    if (cents == null) {
      setProblem('Enter an amount, like 150.');
      return;
    }
    if (cents < minimum) {
      setProblem(`Bids have to be at least ${formatCents(minimum)}.`);
      return;
    }

    setBusy(true);
    try {
      // Signing in here rather than bouncing to /sign-in: the amount
      // they typed is on this screen, and sending them away loses it.
      const account = user ?? (await signInWithGoogle());
      await placeBid(lot, {
        uid: account.uid,
        name: account.displayName?.trim() || 'Someone',
      }, cents);
      setAmount('');
    } catch (caught) {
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
    <Screen>
      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <PageNav fallback="/auctions" />

        <View style={styles.frame}>
          {lot.photos[0] ? (
            <Image
              source={{ uri: lot.photos[0] }}
              style={styles.photo}
              contentFit="cover"
              transition={200}
              accessibilityIgnoresInvertColors
            />
          ) : (
            <RNText style={styles.placeholder}>🖼️</RNText>
          )}
        </View>

        <View style={styles.titleBlock}>
          <Text variant="display">{lot.title}</Text>
          <Text variant="body" color={Colors.inkMuted}>
            {lot.artistName}
          </Text>
        </View>

        <View style={styles.facts}>
          {lot.medium ? <FactTile label="Medium" value={lot.medium} /> : null}
          {lot.dimensions ? <FactTile label="Size" value={lot.dimensions} /> : null}
        </View>

        {lot.description ? (
          <Text variant="body" style={styles.description}>
            {lot.description}
          </Text>
        ) : null}

        <Card style={styles.bidding}>
          <View style={styles.priceRow}>
            <View>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                {lot.bidCount === 0 ? 'Opening bid' : 'Current bid'}
              </Text>
              <Text variant="display">
                {formatCents(lot.bidCount === 0 ? minimum : lot.highestCents)}
              </Text>
              {lot.bidCount > 0 ? (
                <Text variant="caption">
                  {lot.bidCount} bid{lot.bidCount === 1 ? '' : 's'}
                  {lot.highestBidderName ? ` · ${lot.highestBidderName} leading` : ''}
                </Text>
              ) : null}
            </View>

            {open && lot.endsAt ? (
              <Badge label={formatRemaining(lot.endsAt, now)} tint={Colors.brandSoft} />
            ) : (
              <Badge
                label={status === 'sold' ? 'Sold' : status === 'reserveNotMet' ? 'Reserve not met' : 'Ended'}
                tint={status === 'sold' ? Colors.successSoft : Colors.surfaceSunken}
              />
            )}
          </View>

          {/*
            That a reserve exists is public; the number is not. A visible
            reserve is just a higher starting price, and it tells the room
            exactly what the artist is hoping for.
          */}
          {open && lot.reserveCents != null && lot.highestCents < lot.reserveCents ? (
            <Text variant="caption" color={Colors.eyebrow}>
              Reserve not yet met — the artist can decline below it.
            </Text>
          ) : null}

          {leading ? (
            <Text variant="bodyStrong" color={Colors.success}>
              ✓ You’re the highest bidder.
            </Text>
          ) : null}

          {open && !mine ? (
            <View style={styles.bidForm}>
              <Field
                label={`Your bid — ${formatCents(minimum)} or more`}
                value={amount}
                onChangeText={setAmount}
                placeholder={String(Math.ceil(minimum / 100))}
                keyboardType="numeric"
                inputMode="decimal"
                returnKeyType="done"
                onSubmitEditing={onBid}
                editable={!busy}
              />
              {problem ? (
                <Text variant="caption" color={Colors.accent}>
                  {problem}
                </Text>
              ) : null}
              <Button label={busy ? 'Placing…' : 'Place bid'} onPress={busy ? undefined : onBid} />
              <Text variant="caption" color={Colors.inkMuted}>
                Bids are binding offers. Payment and collection are arranged directly with the
                artist — Dibs doesn’t handle the money.
              </Text>
            </View>
          ) : null}

          {open && mine ? (
            <Text variant="caption" color={Colors.inkMuted}>
              This is your lot. You can’t bid on your own work.
            </Text>
          ) : null}

          {!open ? <Outcome lot={lot} status={status} /> : null}
        </Card>

        {bids.length > 0 ? (
          <View style={styles.history}>
            <Text variant="heading">Bidding</Text>
            {bids.map((bid) => (
              <View key={bid.id} style={styles.bidRow}>
                <Text variant="body">{bid.bidderName}</Text>
                <Text variant="bodyStrong">{formatCents(bid.amountCents)}</Text>
              </View>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

/** What happened, once it is over. */
function Outcome({ lot, status }: { lot: Lot; status: ReturnType<typeof lotStatus> }) {
  if (status === 'unsold') {
    return (
      <Text variant="caption" color={Colors.inkMuted}>
        Bidding closed with no offers.
      </Text>
    );
  }

  if (status === 'reserveNotMet') {
    return (
      <Text variant="caption" color={Colors.inkMuted}>
        Bidding closed at {formatCents(lot.highestCents)}, below the artist’s reserve. They may
        still accept it.
      </Text>
    );
  }

  return (
    <Text variant="bodyStrong" color={Colors.success}>
      ✓ Sold to {lot.highestBidderName ?? 'the highest bidder'} for{' '}
      {formatCents(lot.highestCents)}.
    </Text>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  frame: {
    height: 320,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    fontSize: 64,
  },
  titleBlock: {
    gap: Spacing.xs,
  },
  facts: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  description: {
    marginTop: Spacing.xs,
  },
  bidding: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  bidForm: {
    gap: Spacing.md,
  },
  history: {
    gap: Spacing.sm,
  },
  bidRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.surfaceSunken,
  },
});
