import { Tabs } from 'expo-router/js-tabs';

import { SiteHeader, type DiscoveryPlace } from '@/components/discovery/site-header';
import { useAuth } from '@/state/auth';

/** Which header item a route belongs to. */
const PLACES: Record<string, DiscoveryPlace> = {
  index: 'events',
  reservations: 'reservations',
  spaces: 'spaces',
  messages: 'messages',
  account: 'account',
};

/**
 * Hosting mode: the same account and session as organising, under the same
 * header, with the hosting pages in its centre (Explore Events, My
 * Reservations) and My Spaces in the Profile menu. As on the organising side,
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
        Private destinations, reached from the Profile menu once signed in. A
        direct link while signed out falls back to Explore Events.
      */}
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen name="spaces" options={{ title: 'My Spaces', href: null }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages', href: null }} />
        <Tabs.Screen name="account" options={{ title: 'Account settings', href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}
