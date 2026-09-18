import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';

type OptionCardProps = {
  title: string;
  blurb: string;
  glyph?: string;
  selected: boolean;
  onPress: () => void;
};

/**
 * A choice with its consequence written underneath.
 *
 * Pills are right when the options explain themselves — days of the week, a
 * category. They are wrong when the difference between two answers takes a
 * sentence, because then the label alone makes someone guess, and a host
 * guessing about what they are agreeing to is how an organizer arrives to
 * find the wrong thing.
 */
export function OptionCard({ title, blurb, glyph, selected, onPress }: OptionCardProps) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.card,
        selected && styles.selected,
        pressed && styles.pressed,
      ]}>
      <View style={styles.text}>
        <Text variant="heading">{title}</Text>
        <Text variant="caption">{blurb}</Text>
      </View>
      {glyph ? <RNText style={styles.glyph}>{glyph}</RNText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: '#E5DED4',
    backgroundColor: Colors.surface,
  },
  // Selection reads as ink and a tint, matching the pills, rather than as a
  // checkmark nobody looks for.
  selected: {
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  pressed: {
    opacity: 0.8,
  },
  text: {
    flex: 1,
    gap: Spacing.xs,
  },
  glyph: {
    fontSize: 24,
  },
});
