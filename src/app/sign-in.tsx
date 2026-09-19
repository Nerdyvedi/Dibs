import { Redirect, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet } from 'react-native';

import { GoogleSignInButton } from '@/components/google-sign-in-button';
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
  const { user, signInWithGoogle } = useAuth();
  // Where to go once signed in — the venue or event they came from.
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      // Leaving is the redirect below, once the session lands.
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Something went wrong.');
      setBusy(false);
    }
  }

  /**
   * A finished sign-in has to move, and nothing else will move it.
   *
   * The Google popup returns to this screen, and this screen is public — no
   * guard flips, so the router has no reason to navigate. Reacting to the
   * session rather than to the button also covers arriving here already signed
   * in, and the browser's back button landing on it afterwards.
   *
   * Protected routes would redirect too, but only to the anchor route, which
   * would lose the venue the person was in the middle of asking for.
   */
  if (user) {
    return <Redirect href={(redirect as Href | undefined) ?? '/'} />;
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
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ headerShown: false }} />

      <Text variant="display">The Space Fix ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.gap}>
        One tap, no password. We use your Google name and photo so a host can see who’s asking
        for their space.
      </Text>

      {/*
        What an account is for, which this page owes anyone who arrived by
        being interrupted. It used to be a whole tab of its own; this is the
        only place that argument needs to be made.
      */}
      <Card style={styles.reasons}>
        <Text variant="heading">With an account you can</Text>
        <Text variant="body" color={Colors.inkMuted}>
          ✉️ Ask a café, gallery or backyard for a date
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          🗓 Agree a date and publish the event
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          🏠 List a space of your own
        </Text>
      </Card>

      <Card style={styles.card}>
        {busy ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : (
          <GoogleSignInButton onPress={submit} />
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
  reasons: {
    marginTop: Spacing.xl,
    gap: Spacing.sm,
  },
  card: {
    marginTop: Spacing.lg,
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
