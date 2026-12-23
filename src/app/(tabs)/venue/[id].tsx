import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { DetailBody } from '@/components/discovery/venue-detail';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useVenueCatalogue } from '@/hooks/use-listings';

/**
 * One venue on a page of its own, under the site header — what a host's
 * "View listing" opens in a new browser tab. Explore shows the same listing
 * as a dialog over the grid; here there is no grid to return to, so it takes
 * the whole window.
 */
export default function VenueScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { venues, loading } = useVenueCatalogue();
  const { isPhone } = useDiscoveryLayout();
  const venue = venues.find((item) => item.id === id) ?? null;

  return (
    <>
      <Head>
        <title>{venue ? `${venue.name} — Dibs` : 'Venue — Dibs'}</title>
      </Head>
      <DiscoveryPage>
        <BackLink />
        {venue ? (
          <View style={styles.article}>
            <DetailBody venue={venue} isPhone={isPhone} claim={null} />
          </View>
        ) : loading ? null : (
          <EmptyState
            title="We couldn’t find this venue"
            body="It may have been removed, or the link may be wrong."
            action="Explore venues"
            onAction={() => router.replace('/')}
          />
        )}
      </DiscoveryPage>
    </>
  );
}

/**
 * Back to where the visitor came from in the app; opened in a new tab there
 * is nowhere to go back to, so it leads to Explore instead.
 */
function BackLink() {
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  const canGoBack = router.canGoBack();
  return (
    <View style={styles.backRow}>
      <Pressable
        accessibilityRole="link"
        onPress={() => (canGoBack ? router.back() : router.replace('/'))}
        onHoverIn={() => setHovered(true)}
        onHoverOut={() => setHovered(false)}
        style={styles.back}>
        <Text style={[styles.backText, hovered && styles.backTextHover]}>
          <Text aria-hidden>{'‹  '}</Text>
          {canGoBack ? 'Back' : 'Explore all venues'}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  backRow: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
    marginBottom: 14,
  },
  back: {
    alignSelf: 'flex-start',
    paddingVertical: 6,
    paddingHorizontal: 8,
    cursor: 'pointer',
  },
  backText: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  backTextHover: {
    textDecorationLine: 'underline',
  },
  // Narrower than the grid: the photo mosaic is twice as wide as it is tall,
  // and lines of description stay readable.
  article: {
    width: '100%',
    maxWidth: 1120,
    alignSelf: 'center',
  },
});
