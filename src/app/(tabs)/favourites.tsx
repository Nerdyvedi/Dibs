import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { VenueDetail } from '@/components/discovery/venue-detail';
import { VenueGrid } from '@/components/discovery/venue-grid';
import { D } from '@/constants/discovery';
import { findVenue } from '@/data/venues';
import { venueCountLabel, type Venue } from '@/lib/venues';
import { useExploreReset } from '@/state/discovery';
import { useFavourites } from '@/state/favourites';

/**
 * Profile › Favourites: every saved venue, newest first, on the same cards as
 * Explore. Private to this account; nothing here is shared with venues.
 */
export default function FavouritesScreen() {
  const router = useRouter();
  const { resetExplore } = useExploreReset();
  const { favouriteIds, loading, error } = useFavourites();
  const [openVenue, setOpenVenue] = useState<Venue | null>(null);

  // Saves of anything that is not a current listing are skipped rather than
  // shown as an empty card.
  const saved = useMemo(
    () => favouriteIds.map(findVenue).filter((venue): venue is Venue => Boolean(venue)),
    [favouriteIds],
  );

  function explore() {
    resetExplore();
    router.navigate('/');
  }

  return (
    <>
      <Head>
        <title>Your favourites — Dibs</title>
      </Head>

      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="Your favourites"
          subtitle="All your saved venues, in one place."
          count={loading ? undefined : venueCountLabel(saved.length)}
        />

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={D.ink} accessibilityLabel="Loading favourites" />
          </View>
        ) : error && saved.length === 0 ? (
          <EmptyState title="Couldn’t load your favourites" body={error} />
        ) : saved.length > 0 ? (
          <VenueGrid venues={saved} onOpen={setOpenVenue} />
        ) : (
          <EmptyState
            title="No favourites yet"
            body="Tap the heart on any space to save it to your shortlist."
            action="Explore spaces"
            onAction={explore}
          />
        )}
      </DiscoveryPage>

      <VenueDetail venue={openVenue} onClose={() => setOpenVenue(null)} />
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: 84,
    alignItems: 'center',
  },
});
