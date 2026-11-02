import { Redirect, Stack, useLocalSearchParams, type Href } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { Art, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts, MaxFormWidth } from '@/constants/theme';
import { isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/state/auth';

/**
 * One way in: Google.
 *
 * No password to invent, no reset flow, no verification email — and it
 * hands over a name and a photo, so an approval queue shows a person
 * rather than an email address. The trade is that somebody without a
 * Google account has to make one, which is a known cost of this choice.
 */
export default function SignInScreen() {
  const { user, signInWithGoogle } = useAuth();
  // Where to go once signed in — the lot they were about to bid on.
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
   * The Google popup returns to this screen, and this screen is public —
   * no guard flips, so the router has no reason to navigate. Reacting to
   * the session rather than to the button also covers arriving here
   * already signed in, and the back button landing on it afterwards.
   */
  if (user) {
    return <Redirect href={(redirect as Href | undefined) ?? '/'} />;
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}>
      <Stack.Screen options={{ headerShown: false }} />

      <View style={styles.panel}>
        <RNText style={styles.wordmark}>Artful</RNText>

        {!isFirebaseConfigured ? (
          <>
            <RNText style={styles.title}>Firebase isn’t configured</RNText>
            <RNText style={styles.body}>
              Create a .env.local file with your Firebase project config, then restart the dev
              server. The steps are in docs/firebase-setup.md.
            </RNText>
          </>
        ) : (
          <>
            <RNText style={styles.title}>Sign in</RNText>
            <RNText style={styles.body}>
              One tap, no password. We use your Google name so an artist can see who bid, and so
              we know who to come back to about your request to bid.
            </RNText>

            <View style={styles.card}>
              {busy ? (
                <ActivityIndicator color={Art.ink} style={styles.spinner} />
              ) : (
                <GoogleSignInButton onPress={submit} />
              )}

              {error ? <RNText style={styles.problem}>{error}</RNText> : null}

              {Platform.OS !== 'web' ? (
                <RNText style={styles.hint}>
                  Signing in needs a browser for now — open godibz.com. Watching an auction works
                  here without an account.
                </RNText>
              ) : null}
            </View>

            {/*
              What an account is actually for. Worth saying plainly: the
              gate is on bidding, and somebody interrupted on their way to
              a bid deserves to know nothing else was behind it.
            */}
            <RNText style={styles.footnote}>
              Watching auctions needs no account. You’ll need one to request permission to bid, or
              to put work of your own up for sale.
            </RNText>
          </>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Art.background },
  scroll: { flexGrow: 1, justifyContent: 'center', paddingVertical: ArtSpacing.xxl },
  panel: {
    width: '100%',
    maxWidth: MaxFormWidth,
    alignSelf: 'center',
    padding: ArtSpacing.xl,
    gap: ArtSpacing.md,
  },
  wordmark: {
    fontFamily: Fonts.displayBold,
    fontSize: 24,
    color: Art.ink,
    letterSpacing: -0.3,
    marginBottom: ArtSpacing.lg,
  },
  title: { fontFamily: Fonts.displayBold, fontSize: 34, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: Art.inkMuted },
  card: {
    marginTop: ArtSpacing.lg,
    padding: ArtSpacing.lg,
    gap: ArtSpacing.md,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    backgroundColor: Art.surface,
  },
  spinner: { paddingVertical: ArtSpacing.md },
  problem: { fontFamily: Fonts.body, fontSize: 13, color: Art.live },
  hint: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.inkFaint },
  footnote: {
    marginTop: ArtSpacing.lg,
    fontFamily: Fonts.body,
    fontSize: 12,
    lineHeight: 18,
    color: Art.inkFaint,
  },
});
