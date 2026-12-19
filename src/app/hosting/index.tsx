import Head from 'expo-router/head';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';

/**
 * Hosting › Explore Events: where venue owners will find events that
 * organisers have posted while looking for a space. Posting events does not
 * exist yet, so for now this is the page and its empty state.
 */
export default function ExploreEventsScreen() {
  return (
    <>
      <Head>
        <title>Explore events — Dibs</title>
      </Head>

      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="Explore events"
          subtitle="Events looking for a venue in Philadelphia."
        />
        <EmptyState
          title="No events posted yet"
          body="When organisers post an event that needs a space, it will appear here so you can offer yours."
        />
      </DiscoveryPage>
    </>
  );
}
