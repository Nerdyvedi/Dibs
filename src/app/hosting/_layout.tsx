import { Tabs } from 'expo-router/js-tabs';

import { SiteHeader, type DiscoveryPlace } from '@/components/discovery/site-header';
import { useAuth } from '@/state/auth';

/** Which header item a route belongs to. */
const PLACES: Record<string, DiscoveryPlace> = {
  index: 'events',
  reservations: 'reservations',
  listings: 'listings',
  edit: 'listings',
  spaces: 'listings',
  'listing/[venueId]': 'listings',
  messages: 'messages',
  account: 'account',
};

/**
 * Hosting mode: the same account and session as organising, under the same
 * header, with the hosting pages in its centre (Explore Events, My
 * Reservations) and My Listings in the Profile menu. As on the organising side,
 * nothing is a visible tab; the navigator supplies the routes and guards.
 */
export default function HostingLayout() {
  const { user } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'top',
      }}
      tabBar={({ state }) => (
        <SiteHeader
          mode="hosting"
          place={PLACES[state.routes[state.index]?.name ?? ''] ?? null}
        />
      )}>
      {/* Explore Events: the front page of hosting mode, open to anyone. */}
      <Tabs.Screen name="index" options={{ title: 'Explore Events', href: null }} />
      {/* In the header for everyone; asks a signed-out visitor to sign in. */}
      <Tabs.Screen name="reservations" options={{ title: 'My Reservations', href: null }} />
      {/*
        View listing: a host's venue as organisers see it, kept on this side.
        Public like /spaces/…, so a fresh tab isn't sent away before sign-in
        is restored.
      */}
      <Tabs.Screen name="listing/[venueId]" options={{ title: 'Your listing', href: null }} />
      {/*
        Private destinations, reached from the Profile menu once signed in. A
        direct link while signed out falls back to Explore Events.
      */}
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen name="listings" options={{ title: 'My Listings', href: null }} />
        <Tabs.Screen name="edit" options={{ title: 'Edit listing', href: null }} />
        {/* The old address of My Listings, kept so links to it still work. */}
        <Tabs.Screen name="spaces" options={{ title: 'My Listings', href: null }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages', href: null }} />
        <Tabs.Screen name="account" options={{ title: 'Account settings', href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}
