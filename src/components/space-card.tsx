import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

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
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={[styles.hero, { backgroundColor: CategoryTints[space.category] }]}>
        <Badge
          label={CATEGORY_LABELS[space.category]}
          tint={Colors.brand}
          style={styles.categoryBadge}
        />
        <RNText style={styles.heroEmoji}>{space.emoji}</RNText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={favourited ? 'Remove from favourites' : 'Save to favourites'}
          onPress={onToggleFavourite}
          hitSlop={8}
          style={styles.heart}>
          <RNText style={styles.heartGlyph}>{favourited ? '♥' : '♡'}</RNText>
        </Pressable>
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
  );
}

const styles = StyleSheet.create({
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
    padding: Spacing.md,
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
    justifyContent: 'center',
  },
  categoryBadge: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    zIndex: 1,
  },
  heroEmoji: {
    fontSize: 52,
    textAlign: 'center',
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
