import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { D, DFonts } from '@/constants/discovery';
import { isFirebaseConfigured } from '@/lib/firebase';
import { useAuth } from '@/state/auth';

import { DialogShell } from './dialog-shell';

/**
 * Sign-in, asked for in context and only when needed: saving a favourite, or
 * opening Favourites or Messages. It uses the app's real account system
 * (Google, through Firebase) and opens over the page, so whatever the person
 * was looking at is still there when it closes. Cancelling does nothing else.
 */
export function SignInDialog({
  title,
  onCancel,
  onSignedIn,
}: {
  /** The dialog is open while this is set. */
  title: string | null;
  onCancel: () => void;
  onSignedIn: () => void;
}) {
  const { signInWithGoogle } = useAuth();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** Leaves nothing behind for the next prompt. */
  function cancel() {
    setError(null);
    onCancel();
  }

  async function signIn() {
    setError(null);
    setBusy(true);
    try {
      await signInWithGoogle();
      onSignedIn();
    } catch (signInError) {
      setError(signInError instanceof Error ? signInError.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <DialogShell
      visible={title !== null}
      onClose={cancel}
      accessibilityLabel={title ?? 'Sign in'}
      maxWidth={440}>
      <Text role="heading" aria-level={2} style={styles.title}>
        {title}
      </Text>
      <Text style={styles.body}>
        Sign in to keep a private list of favourites and see your messages. Browsing and venue
        contact details never need an account.
      </Text>

      {isFirebaseConfigured ? (
        <View style={styles.actions}>
          {busy ? (
            <ActivityIndicator color={D.ink} accessibilityLabel="Signing in" />
          ) : (
            <GoogleSignInButton onPress={signIn} />
          )}
        </View>
      ) : (
        <Text style={styles.note}>
          Sign-in isn’t set up in this build, so favourites can’t be saved here.
        </Text>
      )}

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      <Text style={styles.fine}>Favourites are private. Saving one never contacts the venue.</Text>
    </DialogShell>
  );
}

const styles = StyleSheet.create({
  title: {
    fontFamily: DFonts.bold,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.9,
    color: D.ink,
    marginTop: 10,
    marginRight: 44,
  },
  body: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
    marginTop: 10,
  },
  actions: {
    marginTop: 22,
    minHeight: 46,
    justifyContent: 'center',
  },
  note: {
    marginTop: 18,
    padding: 14,
    borderRadius: 9,
    backgroundColor: D.soft,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: '#4c4c4c',
  },
  error: {
    marginTop: 12,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#a8322a',
  },
  fine: {
    marginTop: 16,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
});
