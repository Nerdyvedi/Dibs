import { Image } from 'expo-image';
import { StyleSheet, Text as RNText, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { useNow } from '@/hooks/use-lots';
import { formatRemaining } from '@/lib/countdown';
import { formatCents } from '@/lib/money';
import { lotStatus, minimumBidCents, type Lot } from '@/types';

/**
 * One work in the list.
 *
 * The two numbers that decide whether somebody taps are the price and
 * the time left, so they get the bottom row to themselves. Everything
 * else — medium, size, the artist — is context you read after you have
 * already decided to look.
 */
export function LotCard({ lot, onPress }: { lot: Lot; onPress: () => void }) {
  const now = useNow(lot.endsAt);
  const status = lotStatus(lot, now);
  const open = status === 'open';

  return (
    <Card onPress={onPress} style={styles.card}>
      <View style={styles.frame}>
        {/*
          Contained, not covered. A cropped card showing the middle of a
          painting and a detail page showing all of it is a bait and
          switch, and the shape of a piece is information a bidder is
          entitled to before they tap. The sunken frame reads as a mat.
        */}
        {lot.photos[0] ? (
          <Image
            source={{ uri: lot.photos[0] }}
            style={styles.photo}
            contentFit="contain"
            transition={200}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <RNText style={styles.placeholder}>🖼️</RNText>
        )}
      </View>

      <View style={styles.body}>
        <Text variant="spaceName" numberOfLines={2}>
          {lot.title}
        </Text>
        <Text variant="caption" numberOfLines={1}>
          {lot.artistName}
          {lot.medium ? ` · ${lot.medium}` : ''}
        </Text>

        <View style={styles.footer}>
          <View>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              {/*
                Before anybody bids there is no price, only an opening
                ask — calling that "current bid" claims interest the lot
                has not earned yet.
              */}
              {lot.bidCount === 0 ? 'Opening bid' : `${lot.bidCount} bids`}
            </Text>
            <Text variant="heading">
              {formatCents(lot.bidCount === 0 ? minimumBidCents(lot) : lot.highestCents)}
            </Text>
          </View>

          {open && lot.endsAt ? (
            <Badge label={formatRemaining(lot.endsAt, now)} tint={Colors.brandSoft} />
          ) : (
            <Badge
              label={status === 'sold' ? 'Sold' : status === 'reserveNotMet' ? 'Not met' : 'Ended'}
              tint={status === 'sold' ? Colors.successSoft : Colors.surfaceSunken}
            />
          )}
        </View>
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: {
    overflow: 'hidden',
  },
  frame: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
    borderTopLeftRadius: Radii.md,
    borderTopRightRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    fontSize: 52,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  footer: {
    marginTop: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
});
