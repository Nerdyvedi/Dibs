import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AccountAvatar } from '@/components/discovery/account-avatar';
import { DButton } from '@/components/discovery/buttons';
import { DeleteAccountDialog } from '@/components/discovery/delete-account-dialog';
import { DiscoveryPage, ResultsHeader } from '@/components/discovery/page';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { accountName } from '@/lib/sign-in-link';
import { useAuth } from '@/state/auth';
import { useNotify } from '@/state/discovery';

/**
 * Profile › Account settings: who is signed in, signing out, and deleting
 * the account. Nothing to fill in — Dibs keeps only the name, email and photo
 * the sign-in provider supplies.
 */
export default function AccountScreen() {
  const router = useRouter();
  const notify = useNotify();
  const { user, signOut } = useAuth();
  const { isPhone } = useDiscoveryLayout();
  const [deleting, setDeleting] = useState(false);

  // The route is guarded; this covers the moment between sign-out and redirect.
  if (!user) return null;

  const name = accountName(user);
  const displayName = user.displayName?.trim();
  const usesGoogle = user.providerData.some((p) => p.providerId === 'google.com');

  async function signOutNow() {
    router.navigate('/');
    try {
      await signOut();
      notify('Signed out');
    } catch {
      notify('Couldn’t sign out. Try again.');
    }
  }

  return (
    <>
      <Head>
        <title>Account settings — Dibs</title>
      </Head>

      <DiscoveryPage>
        <ResultsHeader level={1} title="Account settings" />

        <View style={styles.column}>
          <View style={[styles.section, isPhone && styles.sectionPhone]}>
            <Text role="heading" aria-level={2} style={styles.sectionTitle}>
              Profile
            </Text>
            <View style={styles.identity}>
              <AccountAvatar account={user} size={isPhone ? 56 : 64} />
              <View style={styles.identityText}>
                <Text style={styles.label}>{displayName ? 'Name' : 'Email'}</Text>
                <Text style={styles.value}>{displayName || user.email || 'Not provided'}</Text>
              </View>
            </View>
            {displayName && user.email ? (
              <View style={styles.row}>
                <Text style={styles.label}>Email</Text>
                <Text style={styles.value}>{user.email}</Text>
              </View>
            ) : null}
            <Text style={styles.note}>
              {usesGoogle
                ? 'Your name and photo come from your Google account.'
                : 'You sign in with a one-time link sent to this email.'}
            </Text>
            <DButton
              variant="secondary"
              label="Sign out"
              accessibilityLabel={`Sign out of ${name}`}
              onPress={signOutNow}
              style={styles.signOut}
            />
          </View>

          <View style={[styles.section, isPhone && styles.sectionPhone]}>
            <Text role="heading" aria-level={2} style={styles.sectionTitle}>
              Delete account
            </Text>
            <Text style={styles.body}>
              Permanently delete your Dibs account and your saved favourites. This can’t be undone.
            </Text>
            <DButton
              variant="secondary"
              label="Delete account"
              onPress={() => setDeleting(true)}
              style={styles.deleteButton}
            />
          </View>
        </View>
      </DiscoveryPage>

      <DeleteAccountDialog
        visible={deleting}
        onClose={() => setDeleting(false)}
        onDeleted={() => {
          setDeleting(false);
          router.replace('/');
          notify('Your account has been deleted');
        }}
      />
    </>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    maxWidth: 640,
    gap: 20,
  },
  section: {
    padding: 24,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: '#fff',
  },
  sectionPhone: {
    padding: 18,
  },
  sectionTitle: {
    fontFamily: DFonts.bold,
    fontSize: 19,
    lineHeight: 25,
    letterSpacing: -0.4,
    color: D.ink,
    marginBottom: 16,
  },
  identity: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 16,
  },
  identityText: {
    flex: 1,
    minWidth: 0,
  },
  row: {
    marginTop: 16,
  },
  label: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 18,
    color: D.muted,
  },
  value: {
    marginTop: 2,
    fontFamily: DFonts.semi,
    fontSize: 16,
    lineHeight: 23,
    color: D.ink,
  },
  note: {
    marginTop: 16,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  signOut: {
    marginTop: 18,
    alignSelf: 'flex-start',
  },
  body: {
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.ink,
  },
  deleteButton: {
    marginTop: 16,
    alignSelf: 'flex-start',
    borderColor: '#b3261e',
  },
});
