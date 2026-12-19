import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { D, DFonts } from '@/constants/discovery';
import { sendClaimVerification, trackInvitation } from '@/lib/onboarding';
import { isPlausibleEmail, resendWait } from '@/lib/sign-in-link';

/**
 * Claiming starts here: the owner gives the address their invitation went
 * to, and the server — having checked that it is that address — emails a
 * one-time link. Opening it proves they hold the address and finishes the
 * claim on the invitation page.
 *
 * Shown in place of the listing inside its own dialog, rather than in a
 * second dialog over it: stacked modals fight over keyboard focus.
 */
export function ClaimForm({
  token,
  venueName,
  emailHint,
  onBack,
}: {
  token: string;
  venueName: string;
  /** "ow•••@example.com": which address the invitation was sent to. */
  emailHint?: string;
  /** Back to the listing. */
  onBack: () => void;
}) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<{ email: string; at: number } | null>(null);
  const tracked = useRef(false);

  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      trackInvitation(token, 'claim_started');
    }
  }, [token]);

  async function send(address: string) {
    setError(null);
    if (!isPlausibleEmail(address)) {
      setError('Enter a valid email address.');
      return;
    }
    setBusy(true);
    try {
      await sendClaimVerification(token, address);
      setSent({ email: address.trim(), at: Date.now() });
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Something went wrong. Try again.');
    } finally {
      setBusy(false);
    }
  }

  const back = (
    <Pressable accessibilityRole="button" onPress={onBack} hitSlop={6} style={styles.back}>
      <Text style={styles.textButtonLabel}>← Back to the listing</Text>
    </Pressable>
  );

  return (
    <View style={styles.form}>
      {back}
      {sent ? (
        <View>
          <Text role="heading" aria-level={2} style={styles.title}>
            Check your email
          </Text>
          <View style={styles.sentBox} role="status" aria-live="polite">
            <Text style={styles.body}>
              We’ve sent a verification link to <Text style={styles.strong}>{sent.email}</Text>.
              Open it on this device to confirm your email and claim{' '}
              <Text style={styles.strong}>{venueName}</Text>.
            </Text>
            <Text style={styles.small}>
              The link works once and expires soon. Can’t find it? Check your spam or promotions
              folder.
            </Text>
          </View>
          <ResendButton sentAt={sent.at} busy={busy} onResend={() => send(sent.email)} />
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
      ) : (
        <View>
          <Text role="heading" aria-level={2} style={styles.title}>
            Claim {venueName}
          </Text>
          <Text style={styles.body}>
            Enter the email address your invitation was sent to
            {emailHint ? (
              <>
                {' '}
                (<Text style={styles.strong}>{emailHint}</Text>)
              </>
            ) : null}
            . We’ll send you a link to confirm it’s you.
          </Text>

          {Platform.OS !== 'web' ? (
            <Text style={styles.note}>
              Claiming needs a browser for now. Open your invitation link on godibz.com.
            </Text>
          ) : (
            <>
              <Text nativeID="claim-email-label" style={styles.label}>
                Email address
              </Text>
              <TextInput
                value={email}
                onChangeText={setEmail}
                onSubmitEditing={() => send(email)}
                placeholder="you@yourvenue.com"
                placeholderTextColor="#8a8780"
                aria-labelledby="claim-email-label"
                accessibilityLabel="Email address"
                autoComplete="email"
                inputMode="email"
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                enterKeyHint="send"
                autoFocus
                style={styles.input}
              />
              <DButton
                label={busy ? 'Sending…' : 'Send verification link'}
                onPress={() => send(email)}
                disabled={busy}
                style={styles.button}
              />
              <ErrorText error={error} />
              <Text style={styles.small}>
                Joining is free during the pilot. No password needed: if you already have a Dibs
                account with this address, the link signs you in to it.
              </Text>
            </>
          )}
        </View>
      )}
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

/** Held back briefly so an impatient double-tap isn't two emails. */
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
      style={styles.button}
    />
  );
}

const styles = StyleSheet.create({
  form: {
    padding: 30,
    paddingTop: 22,
  },
  back: {
    alignSelf: 'flex-start',
    marginBottom: 18,
    paddingVertical: 4,
  },
  title: {
    fontFamily: DFonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: D.ink,
    paddingRight: 36,
  },
  body: {
    marginTop: 10,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
  },
  strong: {
    fontFamily: DFonts.semi,
  },
  small: {
    marginTop: 14,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
  label: {
    marginTop: 20,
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
    marginTop: 14,
  },
  sentBox: {
    marginTop: 14,
    padding: 16,
    borderRadius: 12,
    backgroundColor: D.hero,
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
    marginTop: 16,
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
