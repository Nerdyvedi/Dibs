import type { ReactNode } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { useIsTeam } from '@/hooks/use-concierge';
import { useAuth } from '@/state/auth';

/**
 * Shows its children only to the Dibs team. This is presentation only: the
 * Firestore rules refuse non-team reads and writes whatever the screen shows.
 */
export function TeamGate({ children }: { children: (props: { refresh: () => Promise<void> }) => ReactNode }) {
  const { user, initializing, signInWithGoogle } = useAuth();
  const { isTeam, checking, refresh } = useIsTeam();

  if (initializing || (user && checking)) {
    return <ActivityIndicator color={Colors.ink} style={styles.loading} />;
  }

  if (!user) {
    return (
      <View style={styles.box}>
        <Text variant="heading">Team only</Text>
        <Pressable accessibilityRole="button" onPress={() => void signInWithGoogle()}>
          <Text variant="bodyStrong" color={Colors.eyebrow}>
            Sign in with Google →
          </Text>
        </Pressable>
      </View>
    );
  }

  if (!isTeam) {
    return (
      <View style={styles.box}>
        <Text variant="heading">Team only</Text>
        <Text variant="body" color={Colors.inkMuted}>
          This account isn’t on the Dibs team. If you were just added, check again — access can take
          a moment to reach a signed-in session.
        </Text>
        <Pressable accessibilityRole="button" onPress={() => void refresh()}>
          <Text variant="bodyStrong" color={Colors.eyebrow}>
            Check again
          </Text>
        </Pressable>
      </View>
    );
  }

  return <>{children({ refresh })}</>;
}

const styles = StyleSheet.create({
  loading: {
    marginTop: Spacing.xxl,
  },
  box: {
    gap: Spacing.sm,
    marginTop: Spacing.xl,
  },
});
