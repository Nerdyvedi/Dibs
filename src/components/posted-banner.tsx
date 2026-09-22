import { useState } from 'react';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';

/**
 * The moment of confirmation, for the one screen after posting.
 *
 * Posting used to drop somebody on their profile with the event quietly in a
 * list, which does not feel like anything happened — and "did that work?" is
 * the worst thing to leave a person wondering right after they committed to
 * something. A tick and a sentence, once.
 *
 * Shown on arrival and dismissable, rather than a state on the event: it is
 * about the action just taken, not about the event. Navigating away clears it
 * because it lives in the URL.
 */
export function PostedBanner() {
  const [dismissed, setDismissed] = useState(false);
  if (dismissed) return null;

  return (
    <View style={styles.banner}>
      <View style={styles.tickCircle}>
        <RNText style={styles.tick}>✓</RNText>
      </View>

      <View style={styles.words}>
        <Text variant="heading">Your event is posted</Text>
        <Text variant="caption">
          We’re on it. Follow along below — every step updates as it happens.
        </Text>
      </View>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss"
        onPress={() => setDismissed(true)}
        hitSlop={8}>
        <Text variant="heading" color={Colors.inkMuted}>
          ✕
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginBottom: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.successSoft,
    ...hardShadow(3),
  },
  tickCircle: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.success,
  },
  tick: {
    fontSize: 18,
    lineHeight: 22,
    color: Colors.surface,
  },
  words: {
    flex: 1,
    gap: 2,
  },
});
