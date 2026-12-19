import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';

import { DiscoveryHero } from '@/components/discovery/discovery-hero';
import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { VenueDetail } from '@/components/discovery/venue-detail';
import { VenueGrid } from '@/components/discovery/venue-grid';
import { ClaimForm } from '@/components/onboarding/claim-form';
import { useVenues } from '@/hooks/use-listings';
import { isInviteToken, type InviteSummary } from '@/lib/invite-model';
import { getInvitation } from '@/lib/onboarding';
import { searchVenues, venueCountLabel } from '@/lib/venues';
import { useExploreReset } from '@/state/discovery';

/**
 * Explore — the homepage. Says what Dibs is for, offers one search, and
 * shows every Philadelphia venue straight away. No sign-in, no city to
 * choose, no questionnaire before the photos.
 */
export default function ExploreScreen() {
  const router = useRouter();
  const scroller = useRef<ScrollView>(null);

  /**
   * The search and the open venue live in the URL (/?q=…&venue=…), so a
   * shared or reloaded link shows the same thing, and signing in by an
   * emailed link returns to exactly this view.
   */
  const params = useLocalSearchParams<{ q?: string; venue?: string; invite?: string }>();
  const query = typeof params.q === 'string' ? params.q.trim() : '';
  const venues = useVenues();
  const openVenue =
    (typeof params.venue === 'string' && venues.find((venue) => venue.id === params.venue)) || null;

  /** What is typed; the search runs on submit. */
  const [input, setInput] = useState(query);

  const results = useMemo(() => searchVenues(venues, query), [venues, query]);

  const claim = useInvitedClaim(params.invite, openVenue?.id ?? null);

  // The wordmark and the Explore link both return to the default browse.
  const { exploreResetToken } = useExploreReset();
  const firstToken = useRef(exploreResetToken);
  useEffect(() => {
    if (exploreResetToken === firstToken.current) return;
    setInput('');
    router.setParams({ q: undefined, venue: undefined, invite: undefined });
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [exploreResetToken, router]);

  function submit() {
    router.setParams({ q: input.trim() || undefined });
  }

  function clear() {
    setInput('');
    router.setParams({ q: undefined });
  }

  return (
    <>
      <Head>
        <title>Dibs — Find a venue for your next event</title>
        <meta
          name="description"
          content="Find a venue for your next event in Philadelphia. Discover real spaces, save favourites and contact venues."
        />
        {/* In invitation mode the address holds the token: send it nowhere,
            and keep the page out of search results. Direct children only:
            Head ignores tags inside a fragment. */}
        {params.invite ? <meta name="referrer" content="no-referrer" /> : null}
        {params.invite ? <meta name="robots" content="noindex" /> : null}
      </Head>

      <DiscoveryPage ref={scroller}>
        <DiscoveryHero value={input} onChangeText={setInput} onSubmit={submit} />

        <ResultsHeader
          title={query ? `Venues matching “${query}”` : 'Explore venues in Philadelphia'}
          count={venueCountLabel(results.length)}
          onClear={query ? clear : undefined}
        />

        {results.length > 0 ? (
          <VenueGrid venues={results} onOpen={(venue) => router.setParams({ venue: venue.id })} />
        ) : query ? (
          <EmptyState
            title="No venues match your search"
            body="Try a different event type or venue name, or explore all ten venues."
            action="Show all venues"
            onAction={clear}
          />
        ) : (
          <EmptyState title="Spaces are being added in Philadelphia." body="Check back soon." />
        )}
      </DiscoveryPage>

      <VenueDetail
        venue={openVenue}
        // Closing the listing leaves the invitation too: the claim button
        // belongs to this one venue, not to browsing.
        onClose={() => router.setParams({ venue: undefined, invite: undefined })}
        claim={claim}
      />
    </>
  );
}

/**
 * The claim button, for someone who arrived through an invitation link for
 * the venue that is open — checked with the server, so a made-up or dead
 * invitation shows the ordinary listing. Nothing else ever shows it: not
 * browsing, and not switching to hosting.
 */
function useInvitedClaim(rawToken: string | undefined, venueId: string | null) {
  const token = isInviteToken(rawToken) ? rawToken : null;
  const [invite, setInvite] = useState<{ token: string; summary: InviteSummary } | null>(null);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!token) return;
    let live = true;
    getInvitation(token, 'preview')
      .then((summary) => live && setInvite({ token, summary }))
      .catch(() => live && setInvite({ token, summary: { state: 'invalid' } }));
    return () => {
      live = false;
    };
  }, [token]);

  const summary = invite && invite.token === token ? invite.summary : null;
  const valid =
    token !== null &&
    summary?.state === 'pending' &&
    venueId !== null &&
    summary.venueId === venueId;

  return valid
    ? {
        onClaim: () => setOpen(true),
        form: open ? (
          <ClaimForm
            token={token}
            venueName={summary.venueName ?? ''}
            emailHint={summary.emailHint}
            onBack={() => setOpen(false)}
          />
        ) : null,
      }
    : null;
}
