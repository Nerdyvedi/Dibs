import { Redirect, Stack, useLocalSearchParams, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { StyleSheet, Text } from 'react-native';

import { AuthPage } from '@/components/discovery/auth-page';
import { SignInPanel } from '@/components/discovery/sign-in-panel';
import { D, DFonts } from '@/constants/discovery';
import { safeReturnPath } from '@/lib/sign-in-link';
import { useAuth } from '@/state/auth';

/**
 * The full-page sign-in, for links and flows that need one (the contextual
 * dialog covers the discovery screens). The same two ways in: Google, or a
 * one-time link by email. Signing in and creating an account are one step.
 */
export default function SignInScreen() {
  const { user } = useAuth();
  // Where to go once signed in — the page they came from. Only ever a path on
  // this site, so the parameter cannot send anyone elsewhere.
  const { redirect } = useLocalSearchParams<{ redirect?: string }>();
  const returnTo = safeReturnPath(redirect);

  /**
   * A finished sign-in has to move, and nothing else will move it. Reacting
   * to the session rather than to the button also covers arriving here
   * already signed in, and the back button landing here afterwards.
   */
  if (user) {
    return <Redirect href={returnTo as Href} />;
  }

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      <Head>
        <title>Sign in — Dibs</title>
      </Head>
      <AuthPage
        title="Sign in to Dibs"
        body="Sign in or create an account to save favourites and see your messages. Browsing and venue contact details never need an account.">
        {/* Leaving is the redirect above, once the session lands. */}
        <SignInPanel intent={{ returnTo }} onSignedIn={() => undefined} />
        <Text style={styles.fine}>
          We only use your name, email and photo (if your Google account has one) to run your
          account.
        </Text>
      </AuthPage>
    </>
  );
}

const styles = StyleSheet.create({
  fine: {
    marginTop: 20,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
});
