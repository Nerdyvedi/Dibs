import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

export default function TabsLayout() {
  const isWide = useIsWide();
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
        // On a desktop browser the mustard bar belongs across the top, the way
        // the mockups draw it. Bottom tabs are a phone convention.
        tabBarPosition: isWide ? 'top' : 'bottom',
      }}
      tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Spaces' }} />
      <Tabs.Screen
        name="messages"
        options={{ title: 'Messages', tabBarBadge: unread || undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
