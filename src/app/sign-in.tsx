import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet } from 'react-native';

import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/state/auth';

/**
 * One way in: Google.
 *
 * No password to invent, no reset flow, no verification email — and it hands
 * over a name and a portrait, so a host reading a request sees a person rather
 * than an email address. The trade is that a venue owner without a Google
 * account has to make one, which is a known cost of this choice.
 */
export default function SignInScreen() {
  const { signInWithGoogle } = useAuth();
  const router = useRouter();
  // Where to go once signed in — the venue or event they came from.
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      if (redirect) {
        router.replace(redirect as never);
      }
      // Otherwise the root layout decides where to land.
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  if (!isFirebaseConfigured) {
    return (
      <Screen maxWidth={MaxFormWidth} contentStyle={styles.screen}>
        <Stack.Screen options={{ headerShown: false }} />
        <Card>
          <Text variant="title">Firebase isn’t configured</Text>
          <Text variant="body" color={Colors.inkMuted} style={styles.gap}>
            Create a .env.local file with your Firebase project config, then restart the dev
            server. The steps are in docs/firebase-setup.md.
          </Text>
        </Card>
      </Screen>
    );
  }

  return (
    <Screen maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Text variant="display">The Space Fix ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.gap}>
        One tap, no password. We use your Google name and photo so a host can see who’s asking
        for their space.
      </Text>

      <Card style={styles.card}>
        {busy ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : (
          <Button label="Continue with Google" onPress={submit} />
        )}

        {error && (
          <Text variant="label" color={Colors.accent}>
            {error}
          </Text>
        )}

        {Platform.OS !== 'web' && (
          <Text variant="caption">
            Signing in needs a browser for now — open thespacefix.com. Browsing works here
            without an account.
          </Text>
        )}
      </Card>

      <Text variant="caption" style={styles.footnote}>
        Browsing spaces and events needs no account. You’ll need one to ask a venue for a date or
        to list a space of your own.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },
  gap: {
    marginTop: Spacing.sm,
  },
  card: {
    marginTop: Spacing.xl,
    gap: Spacing.lg,
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  footnote: {
    marginTop: Spacing.xl,
    textAlign: 'center',
  },
});
