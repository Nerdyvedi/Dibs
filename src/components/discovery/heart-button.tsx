import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { D } from '@/constants/discovery';
import type { Venue } from '@/lib/venues';
import { useFavouriteAction } from '@/state/discovery';
import { useFavourites } from '@/state/favourites';

/**
 * Save or remove a venue. The same control, and the same saved state, on the
 * card, in the detail view and on Favourites. Any venue can be saved,
 * whatever its claim status; saving never contacts it.
 */
export function HeartButton({
  venue,
  variant = 'overlay',
  size = 40,
  style,
}: {
  venue: Pick<Venue, 'id' | 'name'>;
  /** Over a photo, or inline beside a heading. */
  variant?: 'overlay' | 'inline';
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { isFavourite } = useFavourites();
  const onHeart = useFavouriteAction();
  const saved = isFavourite(venue.id);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        saved ? `Remove ${venue.name} from favourites` : `Save ${venue.name} to favourites`
      }
      aria-pressed={saved}
      onPress={(event) => {
        // The heart sits over the card; its tap must not also open the venue.
        event.stopPropagation?.();
        onHeart(venue.id);
      }}
      hitSlop={size < 40 ? 5 : 0}
      style={({ pressed }) => [
        styles.heart,
        { width: size, height: size, borderRadius: size / 2 },
        variant === 'overlay' ? styles.overlay : styles.inline,
        pressed && styles.pressed,
        style,
      ]}>
      <Text
        aria-hidden
        style={[
          styles.glyph,
          { fontSize: Math.round(size * 0.72), lineHeight: size },
          saved && styles.saved,
        ]}>
        {saved ? '♥' : '♡'}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  heart: {
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  overlay: {
    boxShadow: '0px 2px 9px rgba(0, 0, 0, 0.13)',
  },
  inline: {
    borderWidth: 1,
    borderColor: D.line,
  },
  pressed: {
    transform: [{ scale: 0.95 }],
  },
  glyph: {
    color: D.ink,
    textAlign: 'center',
    marginTop: -2,
  },
  saved: {
    color: D.coralHeart,
  },
});
