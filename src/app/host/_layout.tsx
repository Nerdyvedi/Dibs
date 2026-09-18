import { Tabs } from 'expo-router/js-tabs';

import { HeaderActions } from '@/components/header-menu';
import { TabBar } from '@/components/tab-bar';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

/**
 * The hosting side of the product. Deliberately its own area rather than a
 * toggle inside the organizer tabs: a host's job — decide on requests, keep
 * listings current — has almost nothing in common with browsing for a space.
 *
 * Same account and same session throughout; only the navigation differs.
 */
export default function HostLayout() {
  const { user } = useAuth();
  const { data: threads } = useThreads(user?.uid);

  const waiting = threads.filter(
    (thread) =>
      thread.ownerId === user?.uid && (thread.status === 'new' || thread.status === 'pending'),
  ).length;

  return (
    <Tabs
      // Top on every size, so the app reads the same on a phone and a laptop.
      screenOptions={{ headerShown: false, tabBarPosition: 'top' }}
      tabBar={(props) => (
        <TabBar
          {...props}
          glyphs={{ index: '🏠', listings: '🗂️', messages: '📥' }}
          // Same slot, opposite ask. Advertising "offer your space" to someone
          // who already has one is silly; what they might not have done is run
          // an event of their own — and it is the way back across, which this
          // side had no route for at all.
          actions={<HeaderActions side="host" />}
        />
      )}>
      <Tabs.Screen name="index" options={{ title: 'Hosting' }} />
      <Tabs.Screen name="listings" options={{ title: 'Listings' }} />
      <Tabs.Screen
        name="messages"
        options={{ title: 'Requests', tabBarBadge: waiting || undefined }}
      />
      {/* In the header now, next to the menu, as on the organizer side. */}
      <Tabs.Screen name="profile" options={{ href: null }} />

      {/* Reachable by navigation, but not tabs in their own right. */}
      <Tabs.Screen name="listing/[id]" options={{ href: null }} />
    </Tabs>
  );
}
