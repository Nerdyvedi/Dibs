import type { User } from 'firebase/auth';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { GoogleSignInButton } from '@/components/google-sign-in-button';
import { D, DFonts } from '@/constants/discovery';
import { isFirebaseConfigured } from '@/lib/firebase';
import { isPlausibleEmail, resendWait, type SignInIntent } from '@/lib/sign-in-link';
import { isCancelledSignIn, useAuth } from '@/state/auth';

import { DButton } from './buttons';

/**
 * One way in, two methods: Google, or a one-time link sent to an email
 * address. The same panel signs in an existing account and creates a new one;
 * nobody has to know which they need.
 *
 * Used by the contextual sign-in dialog and the /sign-in page.
 */
export function SignInPanel({
  intent,
  onSignedIn,
}: {
  /** Where an emailed link returns to, and what it completes there. */
  intent: SignInIntent;
  /**
   * After a Google sign-in, which finishes on this page. Called with the
   * account even if the panel has closed meanwhile (the session landing
   * closes the dialog around it).
   */
  onSignedIn: (user: User) => void;
}) {
  const { signInWithGoogle, sendSignInLink } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState<'google' | 'email' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; at: number } | null>(null);

  if (!isFirebaseConfigured) {
    return (
      <Text style={styles.note}>
        Sign-in isn’t set up in this build, so favourites can’t be saved here.
      </Text>
    );
  }

  if (Platform.OS !== 'web') {
    return (
      <Text style={styles.note}>
        Signing in needs a browser for now. Open godibz.com to sign in. Browsing works here without
        an account.
      </Text>
    );
  }

  async function google() {
    setError(null);
    setBusy('google');
    try {
      onSignedIn(await signInWithGoogle());
    } catch (signInError) {
      // Closing the popup is a choice, not a failure.
      if (!isCancelledSignIn(signInError)) {
        setError(signInError instanceof Error ? signInError.message : 'Something went wrong.');
      }
    } finally {
      setBusy(null);
    }
  }

  async function sendLink(address: string) {
    setError(null);
    if (!isPlausibleEmail(address)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy('email');
    try {
      await sendSignInLink(address, intent);
      setSent({ email: address.trim(), at: Date.now() });
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Something went wrong.');
    } finally {
      setBusy(null);
    }
  }

  if (sent) {
    return (
      <View style={styles.sent}>
        <View style={styles.sentBox} role="status" aria-live="polite">
          <Text role="heading" aria-level={3} style={styles.sentTitle}>
            Check your email
          </Text>
          <Text style={styles.sentBody}>
            We sent a sign-in link to <Text style={styles.strong}>{sent.email}</Text>. Open it on
            this device to finish signing in. You can close this window.
          </Text>
        </View>

        <ResendButton
          sentAt={sent.at}
          busy={busy === 'email'}
          onResend={() => sendLink(sent.email)}
        />
        <Pressable
          accessibilityRole="button"
          onPress={() => {
            setError(null);
            setSent(null);
          }}
          hitSlop={6}
          style={styles.textButton}>
          <Text style={styles.textButtonLabel}>Use a different email</Text>
        </Pressable>

        <ErrorText error={error} />
      </View>
    );
  }

  return (
    <View style={styles.panel}>
      <View style={styles.googleRow}>
        {busy === 'google' ? (
          <ActivityIndicator color={D.ink} accessibilityLabel="Signing in" />
        ) : (
          <GoogleSignInButton onPress={google} />
        )}
      </View>

      <View style={styles.or} aria-hidden>
        <View style={styles.orLine} />
        <Text style={styles.orText}>or</Text>
        <View style={styles.orLine} />
      </View>

      <Text nativeID="sign-in-email-label" style={styles.label}>
        Email
      </Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        onSubmitEditing={() => sendLink(email)}
        placeholder="you@example.com"
        placeholderTextColor="#8a8780"
        aria-labelledby="sign-in-email-label"
        accessibilityLabel="Email"
        autoComplete="email"
        inputMode="email"
        keyboardType="email-address"
        autoCapitalize="none"
        autoCorrect={false}
        enterKeyHint="send"
        style={styles.input}
      />
      <DButton
        label={busy === 'email' ? 'Sending…' : 'Email me a sign-in link'}
        onPress={() => sendLink(email)}
        disabled={busy !== null}
        style={styles.sendButton}
      />
      <Text style={styles.hint}>No password needed. New here? This creates your account.</Text>

      <ErrorText error={error} />
    </View>
  );
}

function ErrorText({ error }: { error: string | null }) {
  if (!error) return null;
  return (
    <Text role="alert" style={styles.error}>
      {error}
    </Text>
  );
}

/** A resend, held back briefly so an impatient double-tap isn't two emails. */
function ResendButton({
  sentAt,
  busy,
  onResend,
}: {
  sentAt: number;
  busy: boolean;
  onResend: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());
  const wait = resendWait(sentAt, now);

  useEffect(() => {
    if (wait <= 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [wait]);

  return (
    <DButton
      variant="secondary"
      label={busy ? 'Sending…' : wait > 0 ? `Resend link in ${wait}s` : 'Resend link'}
      onPress={onResend}
      disabled={busy || wait > 0}
      style={styles.resend}
    />
  );
}

const styles = StyleSheet.create({
  panel: {
    marginTop: 22,
  },
  googleRow: {
    minHeight: 46,
    justifyContent: 'center',
  },
  or: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    marginVertical: 18,
  },
  orLine: {
    flex: 1,
    height: 1,
    backgroundColor: D.line,
  },
  orText: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    color: D.muted,
  },
  label: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
    marginBottom: 6,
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
  sendButton: {
    marginTop: 10,
  },
  hint: {
    marginTop: 10,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
  sent: {
    marginTop: 20,
  },
  sentBox: {
    padding: 16,
    borderRadius: 12,
    backgroundColor: D.hero,
  },
  sentTitle: {
    fontFamily: DFonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: D.ink,
  },
  sentBody: {
    marginTop: 6,
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
  },
  strong: {
    fontFamily: DFonts.semi,
  },
  resend: {
    marginTop: 16,
  },
  textButton: {
    alignSelf: 'center',
    marginTop: 12,
    paddingVertical: 6,
  },
  textButtonLabel: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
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
});
