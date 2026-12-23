import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { StyleSheet, View } from 'react-native';

import { BackLink } from '@/components/discovery/back-link';
import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { VENUE_PAGE_WIDTH, VenueListing } from '@/components/discovery/venue-detail';
import { useVenueCatalogue } from '@/hooks/use-listings';

/**
 * /hosting/listing/:venueId — a host's View listing: the venue exactly as
 * organisers see it on /spaces/:venueId, but under the hosting header, so
 * looking at your own listing doesn't move you to the organising side. Back
 * leads to My Listings when the tab has no history.
 *
 * Public, like the venue page it mirrors: it shows nothing organisers can't
 * see, and a guard would bounce a fresh tab away before sign-in is restored.
 */
export default function HostingListingScreen() {
  const router = useRouter();
  const { venueId } = useLocalSearchParams<{ venueId: string }>();
  const { venues, loading } = useVenueCatalogue();
  const venue = venues.find((item) => item.id === venueId) ?? null;

  return (
    <>
      <Head>
        <title>{venue ? `${venue.name} — Dibs` : 'Your listing — Dibs'}</title>
        {/* A host's preview, not a page for search results: /spaces/… is. */}
        <meta name="robots" content="noindex" />
      </Head>
      <DiscoveryPage>
        <View style={styles.column}>
          <BackLink fallback="/hosting/listings" fallbackLabel="My listings" />
          {venue ? (
            <VenueListing venue={venue} layout="page" claim={null} />
          ) : loading ? null : (
            <EmptyState
              title="We couldn’t find this listing"
              body="It may have been removed, or the link may be wrong."
              action="My listings"
              onAction={() => router.replace('/hosting/listings')}
            />
          )}
        </View>
      </DiscoveryPage>
    </>
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    maxWidth: VENUE_PAGE_WIDTH,
    alignSelf: 'center',
  },
});
