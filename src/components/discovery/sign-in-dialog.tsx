import type { User } from 'firebase/auth';
import { Platform, StyleSheet, Text } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import type { SignInIntent } from '@/lib/sign-in-link';

import { DialogShell } from './dialog-shell';
import { SignInPanel } from './sign-in-panel';

/** The page the person is on now, so an emailed link can bring them back. */
function currentPath(): string {
  if (Platform.OS !== 'web' || typeof window === 'undefined') return '/';
  return window.location.pathname + window.location.search;
}

/**
 * Sign-in, asked for in context and only when needed: saving a favourite, or
 * the Sign in item in the Profile menu. It opens over the page, so whatever
 * the person was looking at is still there when it closes. Cancelling does
 * nothing else.
 */
export function SignInDialog({
  title,
  save,
  onCancel,
  onSignedIn,
}: {
  /** The dialog is open while this is set. */
  title: string | null;
  /** A venue an emailed link should save once it is opened. */
  save?: string;
  onCancel: () => void;
  onSignedIn: (user: User) => void;
}) {
  const intent: SignInIntent = { returnTo: currentPath(), ...(save ? { save } : {}) };

  return (
    <DialogShell
      visible={title !== null}
      onClose={onCancel}
      accessibilityLabel={title ?? 'Sign in'}
      maxWidth={440}>
      <Text role="heading" aria-level={2} style={styles.title}>
        {title}
      </Text>
      <Text style={styles.body}>
        Sign in or create an account to keep a private list of favourites. Browsing and venue
        contact details never need an account.
      </Text>

      <SignInPanel intent={intent} onSignedIn={onSignedIn} />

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
  fine: {
    marginTop: 16,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
});
