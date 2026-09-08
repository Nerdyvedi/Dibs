import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { useIsWide } from '@/hooks/use-breakpoint';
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
  const isWide = useIsWide();
  const { user } = useAuth();
  const { data: threads } = useThreads(user?.uid);

  const waiting = threads.filter(
    (thread) =>
      thread.ownerId === user?.uid && (thread.status === 'new' || thread.status === 'pending'),
  ).length;

  return (
    <Tabs
      screenOptions={{ headerShown: false, tabBarPosition: isWide ? 'top' : 'bottom' }}
      tabBar={(props) => (
        <TabBar {...props} glyphs={{ index: '🏠', listings: '🗂️', messages: '📥' }} />
      )}>
      <Tabs.Screen name="index" options={{ title: 'Hosting' }} />
      <Tabs.Screen name="listings" options={{ title: 'Listings' }} />
      <Tabs.Screen
        name="messages"
        options={{ title: 'Requests', tabBarBadge: waiting || undefined }}
      />

      {/* Reachable by navigation, but not tabs in their own right. */}
      <Tabs.Screen name="listing/[id]" options={{ href: null }} />
      <Tabs.Screen name="onboarding" options={{ href: null }} />
    </Tabs>
  );
}
