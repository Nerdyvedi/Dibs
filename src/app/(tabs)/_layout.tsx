import { Tabs } from 'expo-router/js-tabs';

import { SiteHeader, type DiscoveryPlace } from '@/components/discovery/site-header';
import { useAuth } from '@/state/auth';

/** Which header item a route belongs to. */
const PLACES: Record<string, DiscoveryPlace> = {
  index: 'explore',
  'spaces/[venueId]': 'explore',
  favourites: 'favourites',
  messages: 'messages',
  account: 'account',
  profile: 'profile',
  'edit-profile': 'profile',
  'my-events': 'myEvents',
};

/**
 * The organiser side of Dibs. Its header is the approved v4 one: the
 * wordmark, Explore Spaces, Switch to Hosting, and a Profile menu holding
 * My Profile, My Events, Favourites, Messages and the account. Nothing here is a visible tab —
 * every route is reached from that header — so the navigator is used for
 * its routes and guards only.
 */
export default function TabsLayout() {
  const { user } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarPosition: 'top',
      }}
      tabBar={({ state }) => (
        <SiteHeader place={PLACES[state.routes[state.index]?.name ?? ''] ?? null} />
      )}>
      {/* Explore: the homepage. */}
      <Tabs.Screen name="index" options={{ title: 'Explore', href: null }} />
      {/*
        The earlier Firestore-backed browse. Explore replaces it as the way
        to find venues; the route stays so existing links keep working.
      */}
      <Tabs.Screen name="spaces" options={{ title: 'Spaces', href: null }} />
      {/*
        One venue on a page of its own, opened from a card or a shared link.
        Public: venues are what people send each other links to.
      */}
      <Tabs.Screen name="spaces/[venueId]" options={{ title: 'Venue', href: null }} />
      {/* The venue page's first address; redirects to the one above. */}
      <Tabs.Screen name="venue/[id]" options={{ title: 'Venue', href: null }} />
      {/*
        An organiser's profile, opened from one of their events. Outside the
        guard so a shared link waits for sign-in to be restored; the page
        asks a signed-out visitor to sign in.
      */}
      <Tabs.Screen name="organisers/[uid]" options={{ title: 'Organiser', href: null }} />
      {/*
        Private destinations, reached from the Profile menu once signed in. A
        direct link while signed out falls back to Explore.
      */}
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen name="favourites" options={{ title: 'Favourites', href: null }} />
        <Tabs.Screen name="messages" options={{ title: 'Messages', href: null }} />
        <Tabs.Screen name="account" options={{ title: 'Account settings', href: null }} />
        <Tabs.Screen name="profile" options={{ title: 'My Profile', href: null }} />
        <Tabs.Screen name="edit-profile" options={{ title: 'Edit profile', href: null }} />
        <Tabs.Screen name="my-events" options={{ title: 'My Events', href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}
