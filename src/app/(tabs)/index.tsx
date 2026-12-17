import Head from 'expo-router/head';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ScrollView } from 'react-native';

import { DiscoveryHero } from '@/components/discovery/discovery-hero';
import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { VenueDetail } from '@/components/discovery/venue-detail';
import { VenueGrid } from '@/components/discovery/venue-grid';
import { VENUES } from '@/data/venues';
import { searchVenues, venueCountLabel, type Venue } from '@/lib/venues';
import { useExploreReset } from '@/state/discovery';

/**
 * Explore — the homepage. Says what Dibs is for, offers one search, and
 * shows every Philadelphia venue straight away. No sign-in, no city to
 * choose, no questionnaire before the photos.
 */
export default function ExploreScreen() {
  const scroller = useRef<ScrollView>(null);

  /** What is typed, and what was last searched for. */
  const [input, setInput] = useState('');
  const [query, setQuery] = useState('');
  const [openVenue, setOpenVenue] = useState<Venue | null>(null);

  const results = useMemo(() => searchVenues(VENUES, query), [query]);

  // The wordmark and the Explore link both return to the default browse.
  const { exploreResetToken } = useExploreReset();
  const firstToken = useRef(exploreResetToken);
  useEffect(() => {
    if (exploreResetToken === firstToken.current) return;
    setInput('');
    setQuery('');
    setOpenVenue(null);
    scroller.current?.scrollTo({ y: 0, animated: false });
  }, [exploreResetToken]);

  function submit() {
    setQuery(input.trim());
  }

  function clear() {
    setInput('');
    setQuery('');
  }

  return (
    <>
      <Head>
        <title>Dibs — Find a venue for your next event</title>
        <meta
          name="description"
          content="Find a venue for your next event in Philadelphia. Discover real spaces, save favourites and contact venues."
        />
      </Head>

      <DiscoveryPage ref={scroller}>
        <DiscoveryHero value={input} onChangeText={setInput} onSubmit={submit} />

        <ResultsHeader
          title={query ? `Venues matching “${query}”` : 'Explore venues in Philadelphia'}
          count={venueCountLabel(results.length)}
          onClear={query ? clear : undefined}
        />

        {results.length > 0 ? (
          <VenueGrid venues={results} onOpen={setOpenVenue} />
        ) : query ? (
          <EmptyState
            title="No venues match your search"
            body="Try a different event type or venue name, or explore all ten venues."
            action="Show all venues"
            onAction={clear}
          />
        ) : (
          <EmptyState
            title="Spaces are being added in Philadelphia."
            body="Check back soon."
          />
        )}
      </DiscoveryPage>

      <VenueDetail venue={openVenue} onClose={() => setOpenVenue(null)} />
    </>
  );
}
