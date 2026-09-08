import * as WebBrowser from 'expo-web-browser';
import { Pressable, StyleSheet } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';

/**
 * Opens the handle on instagram.com. For an organizer approaching strangers
 * for a venue, a real account with a history is the cheapest credibility
 * signal there is — and the one hosts said they look for.
 */
export function InstagramLink({ handle }: { handle: string }) {
  if (!handle) return null;

  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`Open @${handle} on Instagram`}
      onPress={() => WebBrowser.openBrowserAsync(`https://instagram.com/${handle}`)}
      hitSlop={6}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
      <Text variant="label" color={Colors.eyebrow}>
        ◎ @{handle}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    alignSelf: 'flex-start',
    marginTop: Spacing.sm,
  },
  pressed: {
    opacity: 0.7,
  },
});
