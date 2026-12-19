import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { DButton } from '@/components/discovery/buttons';
import { VenuePhoto } from '@/components/discovery/venue-photo';
import { Wordmark } from '@/components/discovery/wordmark';
import { VideoEmbed } from '@/components/onboarding/video-embed';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useVenues } from '@/hooks/use-listings';
import {
  deadInviteCopy,
  invitePath,
  isInviteToken,
  previewPath,
  type InviteSummary,
} from '@/lib/invite-model';
import { claimSpace, getInvitation, OnboardingFailure, trackInvitation } from '@/lib/onboarding';
import { venueMeta } from '@/lib/venues';
import { useAuth } from '@/state/auth';

/**
 * YouTube's privacy-enhanced player: no cookies until the owner presses play.
 * The page's address never reaches it — the frame is sent only our origin as
 * its referrer (see video-embed.web.tsx) — so neither does the token.
 */
const VIDEO = 'https://www.youtube-nocookie.com/embed/vWasJP5AlEQ?rel=0';

/**
 * /invite/:token — the personal invitation a venue owner receives.
 *
 * It introduces Dibs, shows the listing we have already made for their space,
 * and leads to it to claim. The same address, with ?step=complete, is where
 * the emailed verification link returns: there the claim itself is made.
 *
 * The token is the only secret in the flow. It is never logged or sent to
 * analytics by the app; the server records views against the invitation's
 * hashed id instead.
 */
export default function InvitationScreen() {
  const params = useLocalSearchParams<{ token: string; step?: string }>();
  const token = isInviteToken(params.token) ? params.token : null;

  return (
    <>
      <Head>
        <title>Your space. New possibilities. — Dibs</title>
        <meta name="robots" content="noindex" />
        <meta name="referrer" content="no-referrer" />
      </Head>
      <InviteFrame>
        {!token ? (
          <DeadInvite summary={{ state: 'invalid' }} />
        ) : params.step === 'complete' ? (
          <CompleteClaim token={token} />
        ) : (
          <Invitation token={token} />
        )}
      </InviteFrame>
    </>
  );
}

/** The page around every state: the wordmark, then one readable column. */
function InviteFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { gutter, isPhone } = useDiscoveryLayout();
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: gutter, paddingTop: insets.top + (isPhone ? 18 : 32) },
      ]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.column}>
        <View style={styles.brand}>
          <Wordmark compact={isPhone} />
        </View>
        <View role="main">{children}</View>
      </View>
    </ScrollView>
  );
}

type Loaded =
  | { status: 'loading' }
  | { status: 'ready'; summary: InviteSummary }
  | { status: 'error'; message: string };

function useInvitation(token: string): [Loaded, () => void] {
  const [attempt, setAttempt] = useState(0);
  // Each answer is kept with the request it answers, so a new token or a
  // retry reads as loading until its own answer arrives.
  const key = `${token}#${attempt}`;
  const [answer, setAnswer] = useState<{ key: string; loaded: Loaded } | null>(null);
  useEffect(() => {
    let live = true;
    getInvitation(token, 'invite')
      .then((summary) => live && setAnswer({ key, loaded: { status: 'ready', summary } }))
      .catch(
        (error) =>
          live &&
          setAnswer({
            key,
            loaded: {
              status: 'error',
              message: error instanceof Error ? error.message : 'Couldn’t load your invitation.',
            },
          }),
      );
    return () => {
      live = false;
    };
  }, [token, key]);
  const loaded: Loaded = answer?.key === key ? answer.loaded : { status: 'loading' };
  return [loaded, () => setAttempt((n) => n + 1)];
}

function Invitation({ token }: { token: string }) {
  const [loaded, retry] = useInvitation(token);

  if (loaded.status === 'loading') return <Spinner label="Loading your invitation" />;
  if (loaded.status === 'error') {
    return (
      <Message title="We couldn’t load your invitation" body={loaded.message}>
        <DButton label="Try again" onPress={retry} style={styles.cta} />
      </Message>
    );
  }
  const { summary } = loaded;
  if (summary.state !== 'pending' || !summary.venueId) return <DeadInvite summary={summary} />;
  return <LiveInvitation token={token} summary={summary} venueId={summary.venueId} />;
}

function LiveInvitation({
  token,
  summary,
  venueId,
}: {
  token: string;
  summary: InviteSummary;
  venueId: string;
}) {
  const router = useRouter();
  const { isPhone } = useDiscoveryLayout();
  // The venue as organisers see it, so a space the team added or corrected in
  // the admin portal shows its own photograph here, not only bundled ones.
  const venue = useVenues().find((candidate) => candidate.id === venueId);

  function claim() {
    trackInvitation(token, 'claim_your_space_clicked');
    router.push(previewPath(venueId, token) as Href);
  }

  return (
    <View>
      <Text style={styles.eyebrow}>
        An invitation for {summary.venueName || venue?.name || 'your space'}
      </Text>
      <Text role="heading" aria-level={1} style={[styles.title, isPhone && styles.titlePhone]}>
        Your space. New possibilities.
      </Text>
      <Text style={styles.lead}>
        Dibs helps people in Philadelphia find the right place for their next event — a book launch,
        a supper club, a workshop, a birthday. We connect venues like yours with event organisers
        who are looking for exactly what you have, at times that suit you.
      </Text>

      <View style={styles.video}>
        <VideoEmbed src={VIDEO} title="Dibs for venue owners" />
      </View>

      <View style={styles.listingCard}>
        {venue ? <VenuePhoto venue={venue} aspectRatio={isPhone ? 1.6 : 2.1} /> : null}
        <View style={styles.listingText}>
          <Text style={styles.listingName}>{summary.venueName || venue?.name}</Text>
          {venue ? <Text style={styles.listingMeta}>{venueMeta(venue)}</Text> : null}
          <Text style={styles.listingBody}>
            We’ve already created a listing for your space. Take a look, make it yours and start
            connecting with event organisers.
          </Text>
        </View>
      </View>

      <DButton label="Claim your space" onPress={claim} style={[styles.cta, styles.primaryCta]} />

      <Text style={styles.pilot}>
        Joining is free during the pilot. You stay in control: you choose which events you accept,
        and nothing is booked without your say-so.
      </Text>
    </View>
  );
}

function DeadInvite({ summary }: { summary: InviteSummary }) {
  const router = useRouter();
  const copy = deadInviteCopy(summary.state) ?? deadInviteCopy('invalid')!;
  return (
    <Message
      title={copy.title}
      body={summary.redeemedByYou ? 'You’ve already claimed this space.' : copy.body}>
      {summary.redeemedByYou ? (
        <DButton
          label="Go to My Listings"
          onPress={() => router.replace('/hosting/listings')}
          style={styles.cta}
        />
      ) : (
        <DButton
          variant="secondary"
          label="Explore Dibs"
          onPress={() => router.replace('/')}
          style={styles.cta}
        />
      )}
    </Message>
  );
}

type Completion = { status: 'working' } | { status: 'error'; failure: OnboardingFailure };

/**
 * The verification link has signed the owner in; now make the claim. The
 * server checks that this account's verified address is the invited one,
 * and the claim is safe to retry, so "Try again" simply asks again.
 */
function CompleteClaim({ token }: { token: string }) {
  const router = useRouter();
  const { user, initializing, signOut } = useAuth();
  const [state, setState] = useState<Completion>({ status: 'working' });
  const [attempt, setAttempt] = useState(0);
  const started = useRef(-1);

  useEffect(() => {
    if (initializing || !user) return;
    // Once per attempt; strict mode runs effects twice in development.
    if (started.current === attempt) return;
    started.current = attempt;

    claimSpace(token)
      .then(() => {
        // Hosting mode is the route, so arriving there is the switch.
        router.replace('/hosting/listings');
      })
      .catch((error) =>
        setState({
          status: 'error',
          failure:
            error instanceof OnboardingFailure
              ? error
              : new OnboardingFailure({
                  reason: 'unknown',
                  message: 'Something went wrong. Try again.',
                }),
        }),
      );
  }, [initializing, user, token, attempt, router]);

  if (!initializing && !user) {
    return (
      <Message
        title="Confirm your email to finish"
        body="Your verification didn’t reach this browser. Open the link from your email on this device, or send yourself a new one.">
        <DButton
          label="Send a new link"
          onPress={() => router.replace(invitePath(token) as Href)}
          style={styles.cta}
        />
      </Message>
    );
  }

  if (state.status === 'working') {
    return <Spinner label="Claiming your space" title="Claiming your space…" />;
  }

  const { failure } = state;
  const wrongAccount = failure.reason === 'wrong-email' || failure.reason === 'unverified';
  const retryable = failure.reason === 'unavailable' || failure.reason === 'unknown';

  return (
    <Message title="We couldn’t claim your space" body={failure.message} alert>
      {retryable ? (
        <DButton
          label="Try again"
          onPress={() => {
            setState({ status: 'working' });
            setAttempt((n) => n + 1);
          }}
          style={styles.cta}
        />
      ) : null}
      {wrongAccount ? (
        <DButton
          label="Sign out and use another email"
          onPress={async () => {
            await signOut().catch(() => undefined);
            router.replace(invitePath(token) as Href);
          }}
          style={styles.cta}
        />
      ) : null}
      {failure.reason === 'claimed' ? (
        <DButton
          variant="secondary"
          label="Go to My Listings"
          onPress={() => router.replace('/hosting/listings')}
          style={styles.cta}
        />
      ) : null}
      <Text style={styles.help}>
        Still stuck? Reply to your invitation email and the Dibs team will sort it out.
      </Text>
    </Message>
  );
}

function Spinner({ label, title }: { label: string; title?: string }) {
  return (
    <View style={styles.spinner}>
      {title ? (
        <Text role="heading" aria-level={1} style={styles.title}>
          {title}
        </Text>
      ) : null}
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
  const router = useRouter();
  return (
    <View>
      <Text role="heading" aria-level={1} style={styles.title}>
        {title}
      </Text>
      <Text role={alert ? 'alert' : undefined} style={styles.lead}>
        {body}
      </Text>
      {children}
      <Pressable
        accessibilityRole="link"
        onPress={() => router.replace('/')}
        style={styles.homeLink}>
        <Text style={styles.homeLinkText}>Go to the Dibs homepage</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: D.page,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 56,
  },
  column: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  brand: {
    alignSelf: 'flex-start',
    marginBottom: 32,
  },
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
  listingCard: {
    marginTop: 26,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: D.line,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  listingText: {
    padding: 18,
  },
  listingName: {
    fontFamily: DFonts.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: D.ink,
  },
  listingMeta: {
    marginTop: 4,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  listingBody: {
    marginTop: 12,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.ink,
  },
  cta: {
    marginTop: 18,
    alignSelf: 'flex-start',
  },
  primaryCta: {
    marginTop: 24,
    minWidth: 220,
  },
  pilot: {
    marginTop: 16,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: D.muted,
  },
  help: {
    marginTop: 18,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 21,
    color: D.muted,
  },
  spinner: {
    paddingVertical: 24,
  },
  spinnerIcon: {
    marginTop: 24,
    alignSelf: 'flex-start',
  },
  homeLink: {
    marginTop: 28,
    alignSelf: 'flex-start',
  },
  homeLinkText: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
  },
});
