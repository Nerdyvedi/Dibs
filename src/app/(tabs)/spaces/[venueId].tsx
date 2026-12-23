import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { VenueListing } from '@/components/discovery/venue-detail';
import { D, DFonts } from '@/constants/discovery';
import { useInvitedClaim } from '@/hooks/use-invited-claim';
import { useVenueCatalogue } from '@/hooks/use-listings';

/** Wide enough for the photo mosaic; past it, lines of text get too long. */
const PAGE_WIDTH = 1120;

/**
 * /spaces/:venueId — one venue on a page of its own, under the site header:
 * its photos across the top, then what it is and how to reach it. Opened
 * from a card on Explore or Favourites, from a host's "View listing", or
 * straight from a shared link.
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
          <BackLink />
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

/**
 * Back to where the visitor came from in the app. Opened straight from a
 * link or in a new tab there is nowhere to go back to, so it leads to
 * Explore instead. The browser's own back button works either way.
 */
function BackLink() {
  const router = useRouter();
  const [hovered, setHovered] = useState(false);
  const canGoBack = router.canGoBack();
  return (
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
  );
}

const styles = StyleSheet.create({
  column: {
    width: '100%',
    maxWidth: PAGE_WIDTH,
    alignSelf: 'center',
  },
  back: {
    alignSelf: 'flex-start',
    marginLeft: -8,
    marginBottom: 12,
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
  form: {
    width: '100%',
    maxWidth: 540,
    alignSelf: 'center',
  },
});
