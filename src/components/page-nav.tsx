import { useRouter, type Href } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';

/**
 * Back and home, for screens pushed onto the stack.
 *
 * Those screens sit outside the tab navigator, so they render no tab bar, and
 * the native stack header shows only a title on web — leaving the browser's
 * back button as the sole way out. Anyone reaching one of these from a link,
 * with no history behind them, was simply stuck.
 */
export function PageNav({ fallback = '/' }: { fallback?: Href }) {
  const router = useRouter();

  return (
    <View style={styles.row}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go back"
        // Landing here directly leaves nothing to go back to, so fall through
        // to a sensible screen rather than doing nothing.
        onPress={() => (router.canGoBack() ? router.back() : router.replace(fallback))}
        hitSlop={8}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
        <Text variant="label">← Back</Text>
      </Pressable>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Go to spaces"
        onPress={() => router.replace('/')}
        hitSlop={8}
        style={({ pressed }) => [styles.item, pressed && styles.pressed]}>
        <Text variant="label" color={Colors.inkMuted}>
          <Text variant="label" color={Colors.brand}>
            ●
          </Text>{' '}
          Common Grounds
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.md,
  },
  item: {
    paddingVertical: Spacing.xs,
  },
  pressed: {
    opacity: 0.6,
  },
});
