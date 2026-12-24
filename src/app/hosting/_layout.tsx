import { Tabs } from 'expo-router/js-tabs';

import { SiteHeader, type DiscoveryPlace } from '@/components/discovery/site-header';
import { useAuth } from '@/state/auth';

/** Which header item a route belongs to. */
const PLACES: Record<string, DiscoveryPlace> = {
  index: 'events',
  reservations: 'reservations',
  listings: 'listings',
  edit: 'listings',
  new: 'listings',
  spaces: 'listings',
  'listing/[venueId]': 'listings',
  'organisers/[uid]': 'events',
  messages: 'messages',
  account: 'account',
};

/**
 * Hosting mode: the same account and session as organising, under the same
 * header, with the hosting pages in its centre (Explore Events, My
 * Reservations, My Listings). As on the organising side,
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
      tabBar={({ state }) => {
        const route = state.routes[state.index]?.name ?? '';
        // Add a space is a full-screen flow with its own top bar.
        if (route === 'new') return null;
        return <SiteHeader mode="hosting" place={PLACES[route] ?? null} />;
      }}>
      {/* Explore Events: the front page of hosting mode, open to anyone. */}
      <Tabs.Screen name="index" options={{ title: 'Explore Events', href: null }} />
      {/* In the header for everyone; each asks a signed-out visitor to sign in. */}
      <Tabs.Screen name="reservations" options={{ title: 'My Reservations', href: null }} />
      <Tabs.Screen name="listings" options={{ title: 'My Listings', href: null }} />
      {/*
        View listing: a host's venue as organisers see it, kept on this side.
        Public like /spaces/…, so a fresh tab isn't sent away before sign-in
        is restored.
      */}
      <Tabs.Screen name="listing/[venueId]" options={{ title: 'Your listing', href: null }} />
      {/*
        An organiser's profile, opened from Discover Organisers. Outside the
        guard so a reload waits for sign-in; the page asks a signed-out
        visitor to sign in, and the rules allow nothing else.
      */}
      <Tabs.Screen name="organisers/[uid]" options={{ title: 'Organiser', href: null }} />
      {/*
        Add a space: full screen, without the site header. Outside the guard
        so a reload of a draft waits for sign-in to be restored instead of
        being sent away; the page asks a signed-out visitor to sign in, and
        nothing it writes is allowed without an account.
      */}
      <Tabs.Screen name="new" options={{ title: 'Add your space', href: null }} />
      {/*
        Private destinations, reached from the Profile menu once signed in. A
        direct link while signed out falls back to Explore Events.
      */}
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen name="edit" options={{ title: 'Edit listing', href: null }} />
        {/* The old address of My Listings, kept so links to it still work. */}
        <Tabs.Screen name="spaces" options={{ title: 'My Listings', href: null }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages', href: null }} />
        <Tabs.Screen name="account" options={{ title: 'Account settings', href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}
