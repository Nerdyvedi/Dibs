import { useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { isCancelledSignIn, useAuth } from '@/state/auth';

import { DButton } from './buttons';
import { DialogShell } from './dialog-shell';

type Step =
  | { kind: 'confirm' }
  | { kind: 'working' }
  | { kind: 'reauth' }
  | { kind: 'linkSent'; email: string };

/**
 * Deleting an account, asked twice: once by the button that opens this, and
 * again here, with what will go said plainly. A sign-in older than a few
 * minutes is confirmed first — Google in a popup, email by a fresh link.
 */
export function DeleteAccountDialog({
  visible,
  onClose,
  onDeleted,
}: {
  visible: boolean;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const { user, hasRecentSignIn, reauthenticateWithGoogle, sendSignInLink, deleteAccount } =
    useAuth();
  const [step, setStep] = useState<Step>({ kind: 'confirm' });
  const [error, setError] = useState<string | null>(null);

  const usesGoogle = Boolean(user?.providerData.some((p) => p.providerId === 'google.com'));

  function close() {
    if (step.kind === 'working') return;
    setStep({ kind: 'confirm' });
    setError(null);
    onClose();
  }

  async function remove() {
    setError(null);
    setStep({ kind: 'working' });
    try {
      if (!(await hasRecentSignIn())) {
        setStep({ kind: 'reauth' });
        return;
      }
      await deleteAccount();
      onDeleted();
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Something went wrong.');
      setStep({ kind: 'confirm' });
    }
  }

  async function confirmWithGoogle() {
    setError(null);
    setStep({ kind: 'working' });
    try {
      await reauthenticateWithGoogle();
    } catch (authError) {
      if (!isCancelledSignIn(authError)) {
        setError(authError instanceof Error ? authError.message : 'Something went wrong.');
      }
      setStep({ kind: 'reauth' });
      return;
    }
    // Confirmed already; carry straight on.
    await remove();
  }

  async function confirmByEmail() {
    if (!user?.email) return;
    setError(null);
    setStep({ kind: 'working' });
    try {
      await sendSignInLink(user.email, { returnTo: '/account' });
      setStep({ kind: 'linkSent', email: user.email });
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Something went wrong.');
      setStep({ kind: 'reauth' });
    }
  }

  return (
    <DialogShell visible={visible} onClose={close} accessibilityLabel="Delete your account" maxWidth={460}>
      <Text role="heading" aria-level={2} style={styles.title}>
        Delete your account?
      </Text>

      {step.kind === 'confirm' || step.kind === 'working' ? (
        <>
          <Text style={styles.body}>This permanently deletes:</Text>
          <View style={styles.list}>
            <Text style={styles.item}>• your Dibs account and sign-in</Text>
            <Text style={styles.item}>• your saved favourites</Text>
            <Text style={styles.item}>• your profile, including any photo you uploaded</Text>
          </View>
          <Text style={[styles.body, styles.strong]}>This can’t be undone.</Text>

          <View style={styles.actions}>
            {step.kind === 'working' ? (
              <ActivityIndicator color={D.ink} accessibilityLabel="Deleting your account" />
            ) : (
              <>
                <DButton variant="danger" label="Delete my account" onPress={remove} />
                <DButton variant="secondary" label="Cancel" onPress={close} />
              </>
            )}
          </View>
        </>
      ) : step.kind === 'reauth' ? (
        <>
          <Text style={styles.body}>
            For your security, confirm it’s you before deleting your account.
          </Text>
          <View style={styles.actions}>
            {usesGoogle ? (
              <DButton variant="danger" label="Confirm with Google and delete" onPress={confirmWithGoogle} />
            ) : (
              <DButton label="Email me a confirmation link" onPress={confirmByEmail} />
            )}
            <DButton variant="secondary" label="Cancel" onPress={close} />
          </View>
        </>
      ) : (
        <>
          <View style={styles.sentBox} role="status">
            <Text style={styles.body}>
              We sent a sign-in link to <Text style={styles.strong}>{step.email}</Text>. Open it on
              this device; it brings you back to Account settings, where you can delete your
              account.
            </Text>
          </View>
          <View style={styles.actions}>
            <DButton variant="secondary" label="Close" onPress={close} />
          </View>
        </>
      )}

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}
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
    marginTop: 12,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
  },
  strong: {
    fontFamily: DFonts.semi,
  },
  list: {
    marginTop: 6,
    gap: 2,
  },
  item: {
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 23,
    color: D.ink,
  },
  actions: {
    marginTop: 24,
    gap: 10,
    minHeight: 46,
    justifyContent: 'center',
  },
  sentBox: {
    marginTop: 4,
    paddingHorizontal: 16,
    paddingBottom: 14,
    borderRadius: 12,
    backgroundColor: D.hero,
  },
  error: {
    marginTop: 14,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#a8322a',
  },
});
