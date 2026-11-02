import { Tabs } from 'expo-router/js-tabs';

import { HeaderActions } from '@/components/header-menu';
import { TabBar } from '@/components/tab-bar';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

export default function TabsLayout() {
  const { user } = useAuth();
  const { data: threads } = useThreads(user?.uid);

  // Requests for spaces this account hosts are the hosting side's work, and
  // are counted there — otherwise this badge sends people to an inbox that
  // does not contain what the badge is pointing at.
  const unread = threads.filter(
    (thread) => thread.organizerId === user?.uid && thread.status === 'new',
  ).length;

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        // Top on every size. Bottom tabs are the phone convention, but this
        // app is used on both and a bar that moves between viewports makes the
        // same product feel like two.
        tabBarPosition: 'top',
      }}
      tabBar={(props) => <TabBar {...props} actions={<HeaderActions />} />}>
      <Tabs.Screen name="index" options={{ title: 'Plan' }} />
      <Tabs.Screen name="spaces" options={{ title: 'Browse spaces' }} />
      <Tabs.Screen name="auctions" options={{ title: 'Auctions' }} />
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
          options={{ title: 'Messages', tabBarBadge: unread || undefined }}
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
