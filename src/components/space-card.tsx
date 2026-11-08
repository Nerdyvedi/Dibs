import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { SpaceImage } from '@/components/space-image';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { CATEGORY_SHORT_LABELS, feeLabel } from '@/data/mock';
import type { Space } from '@/types';

type SpaceCardProps = {
  space: Space;
  favourited?: boolean;
  onPress?: () => void;
  onToggleFavourite?: () => void;
  /** Cover height. The homepage row uses a shorter one than the browse grid. */
  imageHeight?: number;
};

/** At most this many kinds of place on a card; the listing page has them all. */
const CARD_CATEGORIES = 2;

export function SpaceCard({
  space,
  favourited,
  onPress,
  onToggleFavourite,
  imageHeight = 168,
}: SpaceCardProps) {
  const confirmed = Boolean(space.ownerConfirmedAt);
  const kinds = space.categories.slice(0, CARD_CATEGORIES).map((c) => CATEGORY_SHORT_LABELS[c]);

  return (
    /**
     * The favourite control overlays the card but is a sibling of it, not a
     * child. React Native Web renders each Pressable with a button role as a
     * real <button>, and a button inside a button is invalid HTML — it breaks
     * hydration and leaves the inner control unreachable to screen readers.
     */
    <View style={styles.wrapper}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${space.name}, ${space.neighbourhood}. ${
          confirmed ? 'Accepting inquiries' : 'Availability unconfirmed'
        }`}
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={{ height: imageHeight }}>
          <SpaceImage
            photoUrl={space.photos[0]}
            emoji={space.emoji}
            category={space.category}
            height={imageHeight}
          />
          <StatusBadge confirmed={confirmed} />
        </View>

        <View style={styles.body}>
          <Text variant="spaceName" numberOfLines={1}>
            {space.name}
          </Text>

          <View style={styles.meta}>
            <Text variant="caption" color={Colors.ink} numberOfLines={1} style={styles.metaText}>
              <Text variant="caption">📍 </Text>
              {[space.neighbourhood, ...kinds].filter(Boolean).join('  ·  ')}
            </Text>
          </View>

          {space.description ? (
            <Text variant="body" color={Colors.inkMuted} numberOfLines={2} style={styles.blurb}>
              {space.description}
            </Text>
          ) : null}

          {/*
            Not in the homepage mockup, but the two facts an organizer rules a
            place out on. Quiet, at the bottom, so the card still reads as the
            photo, the name and the vibe first.
          */}
          <Text variant="caption" style={styles.facts}>
            Up to {space.capacity} guests · {feeLabel(space.fee)}
          </Text>
        </View>
      </Pressable>

      {onToggleFavourite && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favourited ? 'Remove from favourites' : 'Save to favourites'}
          onPress={onToggleFavourite}
          hitSlop={8}
          style={styles.heart}>
          <RNText style={[styles.heartGlyph, favourited && styles.heartOn]}>
            {favourited ? '♥' : '♡'}
          </RNText>
        </Pressable>
      )}
    </View>
  );
}

/**
 * Whether someone who runs the place has vouched for the listing. Green only
 * when they have: green means "done, confirmed" everywhere in this app.
 */
function StatusBadge({ confirmed }: { confirmed: boolean }) {
  return (
    <View style={styles.status}>
      <View style={[styles.statusDot, confirmed ? styles.statusDotOn : styles.statusDotOff]}>
        {confirmed && <RNText style={styles.statusTick}>✓</RNText>}
      </View>
      <Text variant="label" style={styles.statusLabel}>
        {confirmed ? 'Accepting inquiries' : 'Availability unconfirmed'}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
    flex: 1,
  },
  card: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    ...hardShadow(4),
  },
  pressed: {
    opacity: 0.92,
  },
  status: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: Spacing.md,
    paddingVertical: 5,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  statusDot: {
    width: 18,
    height: 18,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  statusDotOn: {
    backgroundColor: Colors.success,
  },
  statusDotOff: {
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.inkMuted,
  },
  statusTick: {
    color: Colors.onInk,
    fontSize: 11,
    lineHeight: 13,
    fontWeight: '700',
  },
  statusLabel: {
    fontSize: 12,
    lineHeight: 16,
  },
  heart: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    width: 34,
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  heartGlyph: {
    fontSize: 18,
    lineHeight: 21,
    color: Colors.ink,
  },
  heartOn: {
    color: Colors.accent,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.md,
    paddingBottom: Spacing.lg,
    gap: Spacing.xs,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    flexShrink: 1,
  },
  blurb: {
    marginTop: Spacing.xs,
  },
  facts: {
    marginTop: 'auto',
    paddingTop: Spacing.sm,
  },
});
