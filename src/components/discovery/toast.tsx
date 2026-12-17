import { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';

/**
 * A short status line at the bottom of the screen. Announced politely to
 * screen readers, and gone after a couple of seconds. Remount (via `key`) to
 * show a new message.
 */
export function Toast({ message }: { message: string | null }) {
  // Starts visible; a new message remounts this with a fresh timer.
  const [visible, setVisible] = useState(Boolean(message));

  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(() => setVisible(false), 2200);
    return () => clearTimeout(timer);
  }, [message]);

  return (
    <View
      pointerEvents="none"
      role="status"
      accessibilityLiveRegion="polite"
      style={styles.region}>
      {visible && message ? (
        <View style={styles.toast}>
          <Text style={styles.text}>{message}</Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  region: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 28,
    alignItems: 'center',
  },
  toast: {
    maxWidth: '100%',
    backgroundColor: D.ink,
    borderRadius: 28,
    paddingVertical: 11,
    paddingHorizontal: 19,
    boxShadow: '0px 4px 20px rgba(0, 0, 0, 0.13)',
  },
  text: {
    color: '#fff',
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
  },
});
