import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { StyleSheet, View } from 'react-native';

import { BackLink } from '@/components/discovery/back-link';
import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { VENUE_PAGE_WIDTH, VenueListing } from '@/components/discovery/venue-detail';
import { useInvitedClaim } from '@/hooks/use-invited-claim';
import { useVenueCatalogue } from '@/hooks/use-listings';

/**
 * /spaces/:venueId — one venue on a page of its own, under the site header:
 * its photos across the top, then what it is and how to reach it. Opened
 * from a card on Explore or Favourites, or straight from a shared link. A
 * host's "View listing" opens the same listing on the hosting side instead,
 * at /hosting/listing/:venueId.
 *
 * For an unclaimed venue the contact details are its own public business
 * details; there is no Message button. The claim button appears only for
 * someone who arrived through a valid invitation for this venue
 * (?invite=…) — claiming is by private invitation only, never by browsing
 * or by switching to hosting.
 */
export default function VenueScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ venueId: string; invite?: string }>();
  const { venues, loading } = useVenueCatalogue();
  const venue = venues.find((item) => item.id === params.venueId) ?? null;
  const invite = typeof params.invite === 'string' ? params.invite : undefined;
  const claim = useInvitedClaim(invite, venue?.id ?? null);

  return (
    <>
      <Head>
        <title>{venue ? `${venue.name} — Dibs` : 'Venue — Dibs'}</title>
        {venue ? <meta name="description" content={venue.purpose_summary} /> : null}
        {/* With an invitation the address holds its token: send it nowhere,
            and keep the page out of search results. Direct children only:
            Head ignores tags inside a fragment. */}
        {invite ? <meta name="referrer" content="no-referrer" /> : null}
        {invite ? <meta name="robots" content="noindex" /> : null}
      </Head>
      <DiscoveryPage>
        <View style={styles.column}>
          <BackLink fallback="/" fallbackLabel="Explore all venues" />
          {venue && claim?.form ? (
            // The claim form takes the listing's place, at the width it was
            // written for.
            <View style={styles.form}>{claim.form}</View>
          ) : venue ? (
            <VenueListing venue={venue} layout="page" claim={claim} />
          ) : loading ? null : (
            <EmptyState
              title="We couldn’t find this venue"
              body="It may have been removed, or the link may be wrong."
              action="Explore venues"
              onAction={() => router.replace('/')}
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
  form: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
});
