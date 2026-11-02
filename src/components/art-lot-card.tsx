import { Image } from 'expo-image';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Art, ArtRadii, ArtSpacing } from '@/constants/artful';
import { demoPalette } from '@/data/demo-lots';
import { Fonts } from '@/constants/theme';
import { useNow } from '@/hooks/use-lots';
import { formatRemaining } from '@/lib/countdown';
import { formatCents } from '@/lib/money';
import { lotStatus, minimumBidCents, type Lot } from '@/types';

/**
 * A work in the grid, in the Artful style.
 *
 * Image first and almost borderless; the card is a frame for the piece
 * rather than a box around a product. The two facts underneath are the
 * two that decide whether you tap: what it is at now, and how long you
 * have.
 *
 * Contained rather than covered, for the same reason as everywhere else
 * in this product — a cropped thumbnail and an uncropped detail page is
 * a bait and switch, and the shape of a work is information.
 */
export function ArtLotCard({ lot, onPress }: { lot: Lot; onPress: () => void }) {
  const now = useNow(lot.endsAt);
  const palette = demoPalette(lot);
  const status = lotStatus(lot, now);
  const live = status === 'open';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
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
          /*
            A two-tone block, not a stock photograph. The demo lots need
            to occupy the same space a painting would so the grid can be
            judged, but putting somebody's real artwork behind invented
            names and invented bids would be misattribution.
          */
          <View style={styles.swatch} accessibilityLabel="Example artwork">
            <View style={[styles.swatchHalf, { backgroundColor: palette[0] }]} />
            <View style={[styles.swatchHalf, { backgroundColor: palette[1] }]} />
          </View>
        ) : (
          <RNText style={styles.placeholder}>🖼️</RNText>
        )}

        {live ? (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <RNText style={styles.liveLabel}>LIVE</RNText>
          </View>
        ) : null}
      </View>

      <View style={styles.body}>
        <RNText style={styles.title} numberOfLines={1}>
          {lot.title}
        </RNText>
        <RNText style={styles.artist} numberOfLines={1}>
          {lot.artistName}
        </RNText>

        <View style={styles.footer}>
          <View>
            <RNText style={styles.label}>
              {lot.bidCount === 0 ? 'Starting bid' : 'Current bid'}
            </RNText>
            <RNText style={styles.price}>
              {formatCents(lot.bidCount === 0 ? minimumBidCents(lot) : lot.highestCents)}
            </RNText>
          </View>

          <RNText style={[styles.remaining, !live && styles.ended]}>
            {live && lot.endsAt
              ? formatRemaining(lot.endsAt, now)
              : status === 'sold'
                ? 'Sold'
                : 'Ended'}
          </RNText>
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: Art.surface,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    overflow: 'hidden',
  },
  pressed: {
    opacity: 0.88,
  },
  frame: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Art.surfaceMuted,
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  placeholder: {
    fontSize: 40,
  },
  swatch: {
    width: '100%',
    height: '100%',
  },
  swatchHalf: {
    flex: 1,
  },
  liveBadge: {
    position: 'absolute',
    top: ArtSpacing.md,
    left: ArtSpacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: ArtSpacing.sm,
    paddingVertical: 5,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.live,
  },
  liveDot: {
    width: 5,
    height: 5,
    borderRadius: ArtRadii.pill,
    backgroundColor: Art.onInk,
  },
  liveLabel: {
    fontFamily: Fonts.bodyBold,
    fontSize: 10,
    letterSpacing: 0.6,
    color: Art.onInk,
  },
  body: {
    padding: ArtSpacing.lg,
    gap: 2,
  },
  title: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    color: Art.ink,
  },
  artist: {
    fontFamily: Fonts.body,
    fontSize: 13,
    color: Art.inkMuted,
  },
  footer: {
    marginTop: ArtSpacing.md,
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    gap: ArtSpacing.sm,
  },
  label: {
    fontFamily: Fonts.body,
    fontSize: 11,
    color: Art.inkFaint,
  },
  price: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 17,
    color: Art.ink,
  },
  remaining: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 12,
    color: Art.live,
  },
  ended: {
    color: Art.inkFaint,
  },
});
