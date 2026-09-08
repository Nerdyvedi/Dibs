import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { SpaceImage } from '@/components/space-image';

import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, CategoryTints, Colors, Radii, Spacing, StatusTints } from '@/constants/theme';
import { CATEGORY_LABELS, FEE_EMOJI, feeLabel } from '@/data/mock';
import { formatAvailability } from '@/lib/availability';
import type { Space } from '@/types';

type SpaceCardProps = {
  space: Space;
  favourited?: boolean;
  onPress?: () => void;
  onToggleFavourite?: () => void;
};

export function SpaceCard({ space, favourited, onPress, onToggleFavourite }: SpaceCardProps) {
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
        accessibilityLabel={`${space.name}, ${space.neighbourhood}`}
        onPress={onPress}
        style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
        <View style={styles.hero}>
          <SpaceImage
            photoUrl={space.photos[0]}
            emoji={space.emoji}
            category={space.category}
            height={150}
          />
          <Badge
            label={CATEGORY_LABELS[space.category]}
            tint={Colors.brand}
            style={styles.categoryBadge}
          />
        </View>

        <View style={styles.body}>
          <Text variant="spaceName">{space.name}</Text>
          <Text variant="caption">
            📍 {space.neighbourhood}, {space.city}
          </Text>
          <View style={styles.badges}>
            <Badge label={`👥 up to ${space.capacity}`} tint={CategoryTints[space.category]} />
            <Badge
              label={`${FEE_EMOJI[space.fee.model]} ${feeLabel(space.fee)}`}
              tint={StatusTints[space.fee.model]}
            />
            <Badge label={formatAvailability(space.availability)} />
          </View>
        </View>
      </Pressable>

      {onToggleFavourite && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favourited ? 'Remove from favourites' : 'Save to favourites'}
          onPress={onToggleFavourite}
          hitSlop={8}
          style={styles.heart}>
          <RNText style={styles.heartGlyph}>{favourited ? '♥' : '♡'}</RNText>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'relative',
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    boxShadow: `4px 4px 0px ${Colors.ink}`,
  },
  pressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
    boxShadow: `2px 2px 0px ${Colors.ink}`,
  },
  hero: {
    height: 150,
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
  },
  categoryBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    zIndex: 1,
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
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  heartGlyph: {
    fontSize: 17,
    lineHeight: 20,
    color: Colors.ink,
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
  },
});
