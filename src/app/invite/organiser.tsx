import { Redirect, useLocalSearchParams, useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { SignInPanel } from '@/components/discovery/sign-in-panel';
import { InviteFrame } from '@/components/onboarding/invite-frame';
import { VideoEmbed } from '@/components/onboarding/video-embed';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { SITE } from '@/constants/site';
import { useOrganizerEvents } from '@/hooks/use-events';
import { ensureOrganizerProfile } from '@/lib/users';
import { youTubeEmbedUrl } from '@/lib/youtube';
import { useAuth } from '@/state/auth';

/** The page itself, and where it picks up again once someone has signed in. */
const PAGE = '/invite/organiser';
const WELCOME = `${PAGE}?step=welcome`;

/** Where an organiser goes next: their first event, or their own events. */
const FIRST_EVENT: Href = '/plan';
const DASHBOARD: Href = '/profile';

const VIDEO = youTubeEmbedUrl(SITE.organiserVideoUrl);

const BENEFITS = [
  'Discover spaces suited to your event.',
  'Connect directly with venue owners.',
  'Let interested hosts reach out to you.',
];

/**
 * /invite/organiser — the invitation the Dibs team emails event organisers.
 *
 * Unlike a venue owner's invitation there is nothing to claim, so it is one
 * address for everyone and carries no token. It introduces Dibs and signs the
 * organiser in with the usual passwordless email link (or Google). Signing in
 * and creating an account are the same step, so an existing account is
 * signed in to rather than duplicated.
 *
 * The emailed link returns to ?step=welcome, where the account is onboarded
 * as an organiser — a host keeps hosting — and sent on: to create a first
 * event, or, for an organiser who already has events, to their own page.
 *
 * Linked from no navigation, and kept out of search.
 */
export default function OrganiserInvitationScreen() {
  const { step } = useLocalSearchParams<{ step?: string }>();
  return (
    <>
      <Head>
        <title>Find your next space — Dibs</title>
        <meta name="robots" content="noindex" />
      </Head>
      <InviteFrame>{step === 'welcome' ? <Welcome /> : <Invitation />}</InviteFrame>
    </>
  );
}

function Invitation() {
  const router = useRouter();
  const { isPhone } = useDiscoveryLayout();
  const { user, initializing, signOut } = useAuth();
  // Which way in was chosen; the panel is the same either way.
  const [joining, setJoining] = useState<'create' | 'sign-in' | null>(null);
  const panel = useRef<View>(null);

  useEffect(() => {
    if (!joining) return;
    (panel.current as unknown as HTMLElement | null)?.scrollIntoView?.({
      behavior: 'smooth',
      block: 'start',
    });
  }, [joining]);

  const continueOn = () => router.replace(WELCOME as Href);

  return (
    <View>
      <Text style={styles.eyebrow}>An invitation for event organisers</Text>
      <Text role="heading" aria-level={1} style={[styles.title, isPhone && styles.titlePhone]}>
        Find your next space.
      </Text>
      <Text style={styles.lead}>
        Finding a venue shouldn’t feel like a second job. Connect with spaces that want to host
        events like yours.
      </Text>

      {VIDEO ? (
        <View style={styles.video}>
          <VideoEmbed src={VIDEO} title="Dibs for event organisers" />
        </View>
      ) : null}

      <View role="list" style={styles.benefits}>
        {BENEFITS.map((benefit) => (
          <View key={benefit} role="listitem" style={styles.benefit}>
            <View style={styles.tick} aria-hidden>
              <Text style={styles.tickMark}>✓</Text>
            </View>
            <Text style={styles.benefitText}>{benefit}</Text>
          </View>
        ))}
      </View>

      {initializing ? (
        <ActivityIndicator color={D.ink} accessibilityLabel="Loading" style={styles.spinnerIcon} />
      ) : user ? (
        <View>
          <DButton
            label="Continue"
            onPress={continueOn}
            style={[styles.cta, styles.primaryCta]}
          />
          <Text style={styles.signedIn}>
            Signed in{user.email ? ` as ${user.email}` : ''}.{' '}
            <Text
              accessibilityRole="button"
              onPress={() => void signOut().catch(() => undefined)}
              style={styles.inlineLink}>
              Not you? Sign out
            </Text>
          </Text>
        </View>
      ) : joining ? (
        <View ref={panel} style={styles.panel}>
          <Text role="heading" aria-level={2} style={styles.panelTitle}>
            {joining === 'create' ? 'Create your account' : 'Sign in to Dibs'}
          </Text>
          <Text style={styles.panelBody}>
            {joining === 'create'
              ? 'It’s free to join. Use the email you’d like hosts to reach you at.'
              : 'Welcome back. Use the email your account is under.'}
          </Text>
          <SignInPanel intent={{ returnTo: WELCOME }} onSignedIn={continueOn} />
          <Pressable
            accessibilityRole="button"
            onPress={() => setJoining(joining === 'create' ? 'sign-in' : 'create')}
            style={styles.switch}>
            <Text style={styles.switchText}>
              {joining === 'create' ? (
                <>
                  Already have an account? <Text style={styles.inlineLink}>Sign in.</Text>
                </>
              ) : (
                <>
                  New to Dibs? <Text style={styles.inlineLink}>Create an account.</Text>
                </>
              )}
            </Text>
          </Pressable>
        </View>
      ) : (
        <View>
          <DButton
            label="Create an account"
            onPress={() => setJoining('create')}
            style={[styles.cta, styles.primaryCta]}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => setJoining('sign-in')}
            style={styles.switch}>
            <Text style={styles.switchText}>
              Already have an account? <Text style={styles.inlineLink}>Sign in.</Text>
            </Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

type Onboarding = { status: 'working' } | { status: 'done' } | { status: 'error' };

/**
 * After sign-in. Onboards the account as an organiser, then sends a returning
 * organiser to their events and welcomes a new one with their first.
 */
function Welcome() {
  const router = useRouter();
  const { user, initializing } = useAuth();
  const { isPhone } = useDiscoveryLayout();
  const [onboarding, setOnboarding] = useState<Onboarding>({ status: 'working' });
  const [attempt, setAttempt] = useState(0);
  const { data: events, loading: eventsLoading } = useOrganizerEvents(user?.uid);

  useEffect(() => {
    if (!user) return;
    let live = true;
    ensureOrganizerProfile(user.uid)
      .then(() => live && setOnboarding({ status: 'done' }))
      .catch(() => live && setOnboarding({ status: 'error' }));
    return () => {
      live = false;
    };
  }, [user, attempt]);

  if (initializing) return <Spinner label="Signing you in" />;

  if (!user) {
    return (
      <Message
        title="Confirm your email to finish"
        body="Your sign-in didn’t reach this browser. Open the link from your email on this device, or send yourself a new one.">
        <DButton
          label="Send a new link"
          onPress={() => router.replace(PAGE as Href)}
          style={styles.cta}
        />
      </Message>
    );
  }

  if (onboarding.status === 'error') {
    return (
      <Message
        title="We couldn’t finish setting up your account"
        body="You’re signed in, but something went wrong on our side. Try again, or carry on — you can still look for a space."
        alert>
        <DButton
          label="Try again"
          onPress={() => {
            setOnboarding({ status: 'working' });
            setAttempt((n) => n + 1);
          }}
          style={styles.cta}
        />
        <DButton
          variant="secondary"
          label="Explore spaces"
          onPress={() => router.replace('/')}
          style={styles.secondaryCta}
        />
      </Message>
    );
  }

  if (onboarding.status === 'working' || eventsLoading) {
    return <Spinner label="Setting up your account" />;
  }

  // A returning organiser already has events: straight to them.
  if (events.length > 0) return <Redirect href={DASHBOARD} />;

  return (
    <View>
      <Text style={styles.eyebrow}>You’re in</Text>
      <Text role="heading" aria-level={1} style={[styles.title, isPhone && styles.titlePhone]}>
        Welcome to Dibs.
      </Text>
      <Text style={styles.lead}>
        Start with your first event. Tell us what you’re planning — the kind of event, how many
        people, when and roughly where — and we’ll show you spaces that suit it. Hosts who like the
        look of it can reach out to you.
      </Text>
      <DButton
        label="Create your first event"
        onPress={() => router.replace(FIRST_EVENT)}
        style={[styles.cta, styles.primaryCta]}
      />
      <Pressable
        accessibilityRole="link"
        onPress={() => router.replace('/')}
        style={styles.homeLink}>
        <Text style={styles.homeLinkText}>Or browse spaces first</Text>
      </Pressable>
    </View>
  );
}

function Spinner({ label }: { label: string }) {
  return (
    <View style={styles.spinner}>
      <ActivityIndicator color={D.ink} accessibilityLabel={label} style={styles.spinnerIcon} />
    </View>
  );
}

function Message({
  title,
  body,
  alert,
  children,
}: {
  title: string;
  body: string;
  alert?: boolean;
  children?: React.ReactNode;
}) {
  return (
    <View>
      <Text role="heading" aria-level={1} style={styles.title}>
        {title}
      </Text>
      <Text role={alert ? 'alert' : undefined} style={styles.lead}>
        {body}
      </Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  eyebrow: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    lineHeight: 18,
    letterSpacing: 0.4,
    textTransform: 'uppercase',
    color: D.favBadgeInk,
    marginBottom: 10,
  },
  title: {
    fontFamily: DFonts.bold,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1.6,
    color: D.ink,
  },
  titlePhone: {
    fontSize: 31,
    lineHeight: 36,
    letterSpacing: -1.1,
  },
  lead: {
    marginTop: 14,
    fontFamily: DFonts.regular,
    fontSize: 17,
    lineHeight: 26,
    color: D.warmMuted,
  },
  video: {
    marginTop: 26,
  },
  benefits: {
    marginTop: 28,
    gap: 14,
  },
  benefit: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  tick: {
    width: 24,
    height: 24,
    marginTop: 1,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: D.favBadgeBg,
  },
  tickMark: {
    fontFamily: DFonts.bold,
    fontSize: 13,
    lineHeight: 16,
    color: D.favBadgeInk,
  },
  benefitText: {
    flex: 1,
    fontFamily: DFonts.medium,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
  },
  cta: {
    marginTop: 18,
    alignSelf: 'flex-start',
  },
  primaryCta: {
    marginTop: 30,
    minWidth: 220,
  },
  secondaryCta: {
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  switch: {
    marginTop: 16,
    alignSelf: 'flex-start',
  },
  switchText: {
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.warmMuted,
  },
  inlineLink: {
    fontFamily: DFonts.semi,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  signedIn: {
    marginTop: 14,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: D.muted,
  },
  panel: {
    marginTop: 30,
    padding: 22,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: D.line,
    backgroundColor: D.page,
  },
  panelTitle: {
    fontFamily: DFonts.bold,
    fontSize: 22,
    lineHeight: 28,
    letterSpacing: -0.5,
    color: D.ink,
  },
  panelBody: {
    marginTop: 6,
    marginBottom: 4,
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.warmMuted,
  },
  spinner: {
    paddingVertical: 24,
  },
  spinnerIcon: {
    marginTop: 24,
    alignSelf: 'flex-start',
  },
  homeLink: {
    marginTop: 20,
    alignSelf: 'flex-start',
  },
  homeLinkText: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
  },
});
