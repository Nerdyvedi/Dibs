import { useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { ListingPreview, openListingInNewTab } from '@/components/discovery/listing-preview';
import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { VenuePhoto } from '@/components/discovery/venue-photo';
import { SpaceCard } from '@/components/space-card';
import { D, DFonts, DISCOVERY_MAX_WIDTH, useDiscoveryLayout } from '@/constants/discovery';
import { useMyListings, useNotifications } from '@/hooks/use-listings';
import { useMySpaces } from '@/hooks/use-spaces';
import type { Listing } from '@/lib/listing-model';
import { dismissNotification, type PortalNotification } from '@/lib/listings';
import { useAuth } from '@/state/auth';
import { useSignInPrompt } from '@/state/discovery';

/**
 * Hosting › My Listings: the spaces this account has claimed, each with a
 * way to see it as organisers do and a way to edit it. A new owner lands
 * here straight after claiming, with the welcome above their listing.
 *
 * Spaces listed through the earlier listing flow still appear, below.
 *
 * In the header for everyone, so a signed-out visitor is asked to sign in.
 */
export default function MyListingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const requestSignIn = useSignInPrompt();
  const layout = useDiscoveryLayout();
  const { columnGap, rowGap, gutter } = layout;
  const columns = Math.max(1, layout.columns - 1);
  const { data: listings, loading, error } = useMyListings(user?.uid);
  const { data: spaces } = useMySpaces(user?.uid);
  const { data: notifications } = useNotifications(user?.uid);

  const [previewId, setPreviewId] = useState<string | null>(null);
  const [measured, setMeasured] = useState<number | null>(null);
  const available = measured ?? Math.min(layout.width, DISCOVERY_MAX_WIDTH) - gutter * 2;
  const cardWidth = Math.floor((available - columnGap * (columns - 1)) / columns);

  const count = listings.length + spaces.length;
  const welcome = notifications.find((item) => item.kind === 'welcome');

  return (
    <>
      <Head>
        <title>My listings — Dibs</title>
      </Head>

      <DiscoveryPage>
        {welcome && user ? <WelcomeCard uid={user.uid} notification={welcome} /> : null}

        <ResultsHeader
          level={1}
          title="My listings"
          subtitle="The spaces you manage on Dibs."
          count={loading || count === 0 ? undefined : `${count} space${count === 1 ? '' : 's'}`}
        />

        {!user ? (
          <EmptyState
            title="Sign in to see your listings"
            body="Your listings are kept with your Dibs account."
            action="Sign in"
            onAction={() => requestSignIn({ title: 'Sign in to see your listings' })}
          />
        ) : loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={D.ink} accessibilityLabel="Loading your listings" />
          </View>
        ) : error && count === 0 ? (
          <EmptyState title="Couldn’t load your listings" body={error} />
        ) : count > 0 ? (
          <View
            role="list"
            aria-label="Your listings"
            onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
            style={[styles.grid, { columnGap, rowGap }]}>
            {listings.map((listing) => (
              <View key={listing.venueId} role="listitem" style={{ width: cardWidth }}>
                <ListingCard listing={listing} onPreview={() => {
                    if (!openListingInNewTab(listing.venueId)) setPreviewId(listing.venueId);
                  }} />
              </View>
            ))}
            {spaces.map((space) => (
              <View key={space.id} role="listitem" style={{ width: cardWidth }}>
                <SpaceCard space={space} onPress={() => router.push(`/host/listing/${space.id}`)} />
              </View>
            ))}
          </View>
        ) : (
          <EmptyState
            title="No listings yet"
            body="When you claim your space from a Dibs invitation, it appears here, ready to manage."
          />
        )}
      </DiscoveryPage>

      {previewId ? (
        <ListingPreview venueId={previewId} onClose={() => setPreviewId(null)} />
      ) : null}
    </>
  );
}

function ListingCard({ listing, onPreview }: { listing: Listing; onPreview: () => void }) {
  const router = useRouter();
  const location = [listing.neighborhood, listing.address].filter(Boolean).join(' · ');
  const openEditor = () =>
    router.push(`/hosting/edit?venue=${encodeURIComponent(listing.venueId)}` as Href);
  return (
    <View style={styles.card}>
      {/* The space itself opens the full listing; the buttons below stay separate
          so no button sits inside another. */}
      <Pressable
        accessibilityRole="link"
        accessibilityLabel={`Open ${listing.name}`}
        onPress={openEditor}
        style={({ pressed }) => pressed && styles.cardPressed}>
        <VenuePhoto
          venue={{ id: listing.venueId, name: listing.name, gallery: listing.photos }}
          aspectRatio={1.5}
        />
        <View style={styles.cardHeader}>
          <Text role="heading" aria-level={2} style={styles.cardName} numberOfLines={2}>
            {listing.name}
          </Text>
          <Text style={styles.cardMeta} numberOfLines={2}>
            {location || 'Add your location'}
          </Text>
        </View>
      </Pressable>
      <View style={styles.cardFooter}>
        <View style={styles.cardActions}>
          <DButton
            variant="secondary"
            label="View listing"
            accessibilityLabel={`View ${listing.name} as organisers see it`}
            onPress={onPreview}
            style={styles.cardButton}
          />
          <DButton
            label="Edit listing"
            accessibilityLabel={`Edit ${listing.name}`}
            onPress={openEditor}
            style={styles.cardButton}
          />
        </View>
      </View>
    </View>
  );
}

/**
 * The welcome after claiming. It stays until it is dismissed — on any device,
 * since it lives with the account — and claiming again never adds a second.
 */
function WelcomeCard({ uid, notification }: { uid: string; notification: PortalNotification }) {
  const router = useRouter();
  const { isPhone } = useDiscoveryLayout();
  const [dismissing, setDismissing] = useState(false);

  return (
    <View
      role="region"
      aria-label="Welcome to Dibs"
      style={[styles.welcome, isPhone && styles.welcomePhone]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Dismiss welcome message"
        disabled={dismissing}
        onPress={() => {
          setDismissing(true);
          dismissNotification(uid, notification.id).catch(() => setDismissing(false));
        }}
        hitSlop={8}
        style={styles.dismiss}>
        <Text style={styles.dismissGlyph}>×</Text>
      </Pressable>
      <Text
        role="heading"
        aria-level={2}
        style={[styles.welcomeTitle, isPhone && styles.welcomeTitlePhone]}>
        Welcome to Dibs!
      </Text>
      <Text style={styles.welcomeLead}>Thanks for joining us.</Text>
      <Text style={styles.welcomeBody}>
        Event organisers can now reach out to you to host their events at your space. You can
        discuss their requirements, negotiate the terms and accept only the events that make sense
        for you.
      </Text>
      <Text style={styles.welcomeControl}>You’re always in control.</Text>
      <DButton
        label="Manage my space"
        onPress={() =>
          router.push(`/hosting/edit?venue=${encodeURIComponent(notification.venueId)}` as Href)
        }
        style={styles.welcomeButton}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: 84,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  card: {
    borderRadius: 14,
    borderWidth: 1,
    borderColor: D.line,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  cardPressed: {
    opacity: 0.85,
  },
  cardHeader: {
    paddingTop: 16,
    paddingHorizontal: 16,
  },
  cardFooter: {
    paddingHorizontal: 16,
    paddingBottom: 16,
  },
  cardName: {
    fontFamily: DFonts.bold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: D.ink,
  },
  cardMeta: {
    marginTop: 4,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  cardActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 14,
  },
  cardButton: {
    flexGrow: 1,
    flexBasis: 120,
  },
  welcome: {
    marginBottom: 28,
    padding: 28,
    paddingRight: 56,
    borderRadius: 16,
    backgroundColor: D.hero,
  },
  welcomePhone: {
    padding: 20,
    paddingRight: 44,
  },
  dismiss: {
    position: 'absolute',
    top: 12,
    right: 14,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 16,
  },
  dismissGlyph: {
    fontFamily: DFonts.regular,
    fontSize: 24,
    lineHeight: 26,
    color: D.muted,
  },
  welcomeTitle: {
    fontFamily: DFonts.bold,
    fontSize: 30,
    lineHeight: 36,
    letterSpacing: -1,
    color: D.ink,
  },
  welcomeTitlePhone: {
    fontSize: 24,
    lineHeight: 30,
  },
  welcomeLead: {
    marginTop: 8,
    fontFamily: DFonts.semi,
    fontSize: 17,
    lineHeight: 25,
    color: D.ink,
  },
  welcomeBody: {
    marginTop: 8,
    maxWidth: 640,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 25,
    color: D.ink,
  },
  welcomeControl: {
    marginTop: 8,
    fontFamily: DFonts.semi,
    fontSize: 16,
    lineHeight: 25,
    color: D.ink,
  },
  welcomeButton: {
    marginTop: 18,
    alignSelf: 'flex-start',
  },
});
