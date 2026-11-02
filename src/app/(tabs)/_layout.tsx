import { Tabs } from 'expo-router/js-tabs';

import { ArtNav } from '@/components/art-nav';
import { useAuth } from '@/state/auth';

export default function TabsLayout() {
  const { user } = useAuth();

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Top on every size. Bottom tabs are the phone convention, but this
        // app is used on both and a bar that moves between viewports makes the
        // same product feel like two.
        tabBarPosition: 'top',
      }}
      tabBar={(props) => <ArtNav {...props} />}>
      {/*
        The artists build. Same codebase as the venue marketplace, a
        different product: an artist arriving to sell a painting has no
        event to plan, and leading them with "Plan" sends the people
        most likely to use this to the one screen that is not for them.

        The space-side screens still exist and still work — they are
        reachable by URL, and the routes below keep them registered —
        they are simply not what this build is about.
      */}
      <Tabs.Screen name="index" options={{ title: 'Discover' }} />
      <Tabs.Screen name="auctions" options={{ title: 'Ending Soon' }} />
      <Tabs.Screen name="spaces" options={{ href: null }} />
      {/*
        Nothing here for someone signed out: no conversations, and no profile.
        Signing in was a tab titled "Sign in", which spent the most prominent
        row on the screen on a chore — nobody opens a marketplace in order to
        log in. It lives in the header menu now, and still interrupts anyone
        who tries to do something that actually needs an account.
      */}
      <Tabs.Protected guard={!!user}>
        <Tabs.Screen
          name="messages"
          // Hidden, not retitled. This inbox is venue conversations; calling
          // it "My Bids" would promise a bidding dashboard and deliver
          // somebody else's product. The real one is still to build.
          options={{ href: null }}
        />
        {/*
          Reachable, but not a tab: the avatar in the header goes here. The
          centre row is for moving around the marketplace, and your own
          profile is not part of it.
        */}
        <Tabs.Screen name="profile" options={{ href: null }} />
      </Tabs.Protected>
    </Tabs>
  );
}
