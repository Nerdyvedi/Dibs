import { useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';

import { D, DFonts } from '@/constants/discovery';

/**
 * Back to where the visitor came from in the app. Opened straight from a
 * link or in a new tab there is nowhere to go back to, so it leads to
 * `fallback` instead, named by `fallbackLabel`. The browser's own back button
 * works either way.
 */
export function BackLink({ fallback, fallbackLabel }: { fallback: Href; fallbackLabel: string }) {
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  const canGoBack = router.canGoBack();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => (canGoBack ? router.back() : router.replace(fallback))}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={styles.back}>
      <Text style={[styles.backText, hovered && styles.backTextHover]}>
        <Text aria-hidden>{'‹  '}</Text>
        {canGoBack ? 'Back' : fallbackLabel}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  back: {
    alignSelf: 'flex-start',
    marginLeft: -8,
    marginBottom: 12,
    paddingVertical: 6,
    paddingHorizontal: 8,
    cursor: 'pointer',
  },
  backText: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  backTextHover: {
    textDecorationLine: 'underline',
  },
});
