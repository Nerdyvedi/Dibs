import { Redirect, useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Platform, StyleSheet, Text, TextInput, View } from 'react-native';

import { AuthPage } from '@/components/discovery/auth-page';
import { DButton } from '@/components/discovery/buttons';
import { D, DFonts } from '@/constants/discovery';
import { findVenue } from '@/data/venues';
import { setFavourite } from '@/lib/favourites';
import { getAuthInstance, isFirebaseConfigured } from '@/lib/firebase';
import { readPendingSignIn } from '@/lib/pending-sign-in';
import { isPlausibleEmail, readIntentFromUrl, type SignInIntent } from '@/lib/sign-in-link';
import { useAuth } from '@/state/auth';
import { useNotify } from '@/state/discovery';

type Status =
  | { kind: 'working' }
  | { kind: 'needEmail' }
  | { kind: 'invalid' }
  | { kind: 'error'; message: string };

/**
 * Where an emailed sign-in link lands. It signs the person in, finishes what
 * they were doing when they asked for the link (saving a venue), and returns
 * them to the page they were on.
 *
 * Opened in the browser that asked for the link, the email is remembered and
 * nothing is asked. Opened elsewhere, the email is asked for once, as Firebase
 * requires, so a forwarded link cannot sign in whoever clicks it.
 */
export default function FinishSignInScreen() {
  const router = useRouter();
  const notify = useNotify();
  const { user, isSignInLink, completeSignInLink } = useAuth();

  const [status, setStatus] = useState<Status>({ kind: 'working' });
  const [email, setEmail] = useState('');
  /** Where to go once the new session has reached the app's context. */
  const [destination, setDestination] = useState<string | null>(null);
  const intent = useRef<SignInIntent>({ returnTo: '/' });
  // A link works once. Strict mode runs effects twice in development; the
  // second attempt would fail on the already-used link and show an error.
  const started = useRef(false);

  async function finish(address: string) {
    setStatus({ kind: 'working' });
    try {
      const user = await completeSignInLink(window.location.href, address);
      const save = intent.current.save;
      if (save && findVenue(save)) {
        await setFavourite(user.uid, save, true)
          .then(() => notify('Added to favourites'))
          .catch(() => notify('Signed in, but couldn’t save the venue. Try again.'));
      }
      setDestination(intent.current.returnTo);
    } catch (error) {
      setStatus({
        kind: 'error',
        message: error instanceof Error ? error.message : 'Something went wrong. Try again.',
      });
    }
  }

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    void (async () => {
      if (Platform.OS !== 'web' || !isFirebaseConfigured) {
        setStatus({ kind: 'invalid' });
        return;
      }
      // Let a restored session settle before the link replaces it.
      await getAuthInstance().authStateReady();

      const href = window.location.href;
      if (!isSignInLink(href)) {
        setStatus({ kind: 'invalid' });
        return;
      }
      intent.current = readIntentFromUrl(href);

      const pending = readPendingSignIn();
      if (pending) {
        await finish(pending.email);
      } else {
        setStatus({ kind: 'needEmail' });
      }
    })();
    // Runs once, for the URL the page opened with.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Private pages check the session in context, so leave only once it is
  // there; navigating on the bare promise could bounce off a guard.
  if (destination && user) {
    return <Redirect href={destination as Href} />;
  }

  function backToSignIn() {
    // A claim's verification link goes back to its invitation, which sends
    // a new one; an ordinary sign-in goes back to the sign-in page.
    const returnTo = intent.current.returnTo;
    if (returnTo.startsWith('/invite/')) {
      router.replace(returnTo.split('?')[0] as Href);
      return;
    }
    router.replace(
      `/sign-in?redirect=${encodeURIComponent(intent.current.returnTo)}` as Href,
    );
  }

  return (
    <>
      <Head>
        <title>Signing in — Dibs</title>
        <meta name="robots" content="noindex" />
        {/* The address holds the one-time code and, for a claim, the invitation token. */}
        <meta name="referrer" content="no-referrer" />
      </Head>

      {status.kind === 'working' ? (
        <AuthPage title="Signing you in…">
          <View style={styles.spinner}>
            <ActivityIndicator color={D.ink} accessibilityLabel="Signing in" />
          </View>
        </AuthPage>
      ) : status.kind === 'needEmail' ? (
        <AuthPage
          title="Confirm your email"
          body="This link was opened in a different browser from the one that asked for it. Enter the email address it was sent to.">
          <Text nativeID="finish-email-label" style={styles.label}>
            Email
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => isPlausibleEmail(email) && finish(email)}
            placeholder="you@example.com"
            placeholderTextColor="#8a8780"
            aria-labelledby="finish-email-label"
            accessibilityLabel="Email"
            autoComplete="email"
            inputMode="email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
            style={styles.input}
          />
          <DButton
            label="Continue"
            onPress={() => finish(email)}
            disabled={!isPlausibleEmail(email)}
            style={styles.button}
          />
        </AuthPage>
      ) : status.kind === 'invalid' ? (
        <AuthPage
          title="This link can’t be used"
          body="It isn’t a valid sign-in link, or it was opened somewhere sign-in isn’t available.">
          <DButton label="Explore venues" onPress={() => router.replace('/')} style={styles.button} />
        </AuthPage>
      ) : (
        <AuthPage title="Couldn’t sign you in">
          <Text role="alert" style={styles.error}>
            {status.message}
          </Text>
          <DButton label="Send a new link" onPress={backToSignIn} style={styles.button} />
          <DButton
            variant="secondary"
            label="Explore venues"
            onPress={() => router.replace('/')}
            style={styles.secondButton}
          />
        </AuthPage>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  spinner: {
    marginTop: 28,
    alignItems: 'flex-start',
  },
  label: {
    marginTop: 24,
    marginBottom: 6,
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
    fontFamily: DFonts.regular,
    fontSize: 16,
    color: D.ink,
  },
  button: {
    marginTop: 18,
  },
  secondButton: {
    marginTop: 10,
  },
  error: {
    marginTop: 12,
    fontFamily: DFonts.medium,
    fontSize: 15,
    lineHeight: 22,
    color: '#a8322a',
  },
});
