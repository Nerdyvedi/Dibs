import { Link, Slot, usePathname, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';

import { Button, Notice } from '@/components/admin/ui';
import { Wordmark } from '@/components/discovery/wordmark';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { admin, AdminFailure } from '@/lib/admin';
import { isFirebaseConfigured } from '@/lib/firebase';
import { isPlausibleEmail } from '@/lib/sign-in-link';
import { useAuth } from '@/state/auth';

/**
 * The internal admin portal, served at admin.godibz.com and linked from
 * nowhere on the public site.
 *
 * What this layout shows is presentation only. Every screen reads and writes
 * through the adminApi function, which checks the caller's verified email
 * against the backend allowlist on every request; an account that gets past
 * this screen somehow still gets nothing from the server.
 */
export default function AdminLayout() {
  return (
    <>
      <Head>
        <title>Dibs admin</title>
        <meta name="robots" content="noindex, nofollow" />
      </Head>
      <Gate />
    </>
  );
}

type Session =
  | { status: 'checking' }
  | { status: 'ok'; email: string }
  | { status: 'forbidden'; message: string }
  | { status: 'error'; message: string };

function Gate() {
  const { user, initializing } = useAuth();
  const [session, setSession] = useState<{ uid: string; session: Session } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!user) return;
    let live = true;
    admin
      .session()
      .then(({ email }) => live && setSession({ uid: user.uid, session: { status: 'ok', email } }))
      .catch((error) => {
        if (!live) return;
        const forbidden =
          error instanceof AdminFailure &&
          (error.reason === 'forbidden' || error.reason === 'unauthenticated');
        setSession({
          uid: user.uid,
          session: {
            status: forbidden ? 'forbidden' : 'error',
            message: error instanceof Error ? error.message : 'Couldn’t check your access.',
          },
        });
      });
    return () => {
      live = false;
    };
  }, [user, attempt]);

  if (!isFirebaseConfigured) {
    return (
      <Centered>
        <Notice tone="error">Firebase isn’t configured in this build.</Notice>
      </Centered>
    );
  }
  if (initializing) return <Centered spinner />;
  if (!user) return <SignIn />;

  const current: Session = session?.uid === user.uid ? session.session : { status: 'checking' };
  if (current.status === 'checking') return <Centered spinner />;
  if (current.status !== 'ok') {
    return (
      <Centered>
        <Text variant="title">
          {current.status === 'forbidden' ? 'No access' : 'Couldn’t open the portal'}
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          {current.message}
        </Text>
        <Text variant="caption">Signed in as {user.email ?? 'an account without an email'}.</Text>
        <View style={styles.row}>
          {current.status === 'error' ? (
            <Button label="Try again" onPress={() => setAttempt((n) => n + 1)} />
          ) : null}
          <SignOut />
        </View>
      </Centered>
    );
  }

  return <Shell email={current.email} />;
}

function Centered({ children, spinner }: { children?: React.ReactNode; spinner?: boolean }) {
  return (
    <View style={styles.centered}>
      <View style={styles.centeredBox}>
        <Wordmark />
        {spinner ? <ActivityIndicator color={Colors.ink} /> : children}
      </View>
    </View>
  );
}

function SignOut() {
  const { signOut } = useAuth();
  return <Button variant="secondary" label="Sign out" onPress={() => void signOut()} />;
}

/**
 * The existing passwordless sign-in: a one-time link to the address, which
 * returns here. No registration and no Google button — an account is only
 * useful here if its address is on the allowlist, which the server checks.
 */
function SignIn() {
  const { sendSignInLink } = useAuth();
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sent, setSent] = useState<string | null>(null);

  async function send() {
    setError(null);
    if (!isPlausibleEmail(email)) return setError('Enter your email address.');
    setBusy(true);
    try {
      await sendSignInLink(email, { returnTo: '/admin' });
      setSent(email.trim());
    } catch (sendError) {
      setError(sendError instanceof Error ? sendError.message : 'Couldn’t send the link.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Centered>
      <Text variant="title">Admin sign-in</Text>
      {Platform.OS !== 'web' ? (
        <Notice>The admin portal works in a browser.</Notice>
      ) : sent ? (
        <Notice tone="success">
          Check {sent} for a sign-in link. Open it in this browser to continue.
        </Notice>
      ) : (
        <>
          <Text variant="body" color={Colors.inkMuted}>
            We’ll email you a one-time sign-in link.
          </Text>
          <TextInput
            value={email}
            onChangeText={setEmail}
            onSubmitEditing={() => void send()}
            placeholder="you@godibz.com"
            placeholderTextColor={Colors.inkFaint}
            accessibilityLabel="Email address"
            autoCapitalize="none"
            autoCorrect={false}
            inputMode="email"
            autoComplete="email"
            style={styles.input}
          />
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button label={busy ? 'Sending…' : 'Email me a link'} onPress={() => void send()} disabled={busy} />
        </>
      )}
    </Centered>
  );
}

const NAV = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/venues', label: 'Venues' },
  { href: '/admin/organisers', label: 'Organisers' },
  { href: '/admin/events', label: 'Events' },
  { href: '/admin/invitations', label: 'Invitations' },
  { href: '/admin/audit', label: 'Audit logs' },
] as const;

function Shell({ email }: { email: string }) {
  const pathname = usePathname();
  const wide = useIsWide();
  const active = (href: string) =>
    href === '/admin' ? pathname === '/admin' : pathname === href || pathname.startsWith(`${href}/`);

  return (
    <View style={[styles.shell, !wide && styles.shellNarrow]}>
      <View style={[styles.sidebar, !wide && styles.sidebarNarrow]}>
        <View style={styles.brand}>
          <Wordmark compact />
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Admin
          </Text>
        </View>
        <View style={[styles.nav, !wide && styles.navNarrow]} role="navigation">
          {NAV.map((item) => (
            <Link key={item.href} href={item.href as Href} asChild>
              <Pressable
                aria-current={active(item.href) ? 'page' : undefined}
                style={StyleSheet.flatten([styles.navItem, active(item.href) && styles.navActive])}>
                <Text variant="bodyStrong" color={active(item.href) ? Colors.onInk : Colors.ink}>
                  {item.label}
                </Text>
              </Pressable>
            </Link>
          ))}
        </View>
        {wide ? <View style={styles.grow} /> : null}
        <View style={styles.account}>
          <Text variant="caption" numberOfLines={1}>
            {email}
          </Text>
          <SignOut />
        </View>
      </View>
      <ScrollView style={styles.main} contentContainerStyle={styles.mainContent}>
        <Slot />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  centered: {
    flex: 1,
    minHeight: '100%' as unknown as number,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
    backgroundColor: Colors.background,
  },
  centeredBox: {
    width: '100%',
    maxWidth: 420,
    gap: Spacing.md,
    padding: Spacing.xl,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: Spacing.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.sm,
    fontFamily: Fonts.body,
    fontSize: 16,
    color: Colors.ink,
  },
  shell: { flex: 1, flexDirection: 'row', backgroundColor: Colors.background },
  shellNarrow: { flexDirection: 'column' },
  sidebar: {
    width: 232,
    gap: Spacing.lg,
    padding: Spacing.lg,
    borderRightWidth: Border.width,
    borderRightColor: Border.color,
    backgroundColor: Colors.surface,
  },
  sidebarNarrow: {
    width: '100%',
    borderRightWidth: 0,
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
    gap: Spacing.sm,
  },
  brand: { flexDirection: 'row', alignItems: 'center', gap: Spacing.sm },
  nav: { gap: 2 },
  navNarrow: { flexDirection: 'row', flexWrap: 'wrap' },
  navItem: { paddingHorizontal: Spacing.md, paddingVertical: Spacing.sm, borderRadius: Radii.sm },
  navActive: { backgroundColor: Colors.ink },
  grow: { flex: 1 },
  account: { gap: Spacing.sm },
  main: { flex: 1 },
  mainContent: { padding: Spacing.xl, maxWidth: 1240, width: '100%' },
});
