import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

export default function TabsLayout() {
  const isWide = useIsWide();
  const { user } = useAuth();
  const { data: threads } = useThreads(user?.uid);

  const unread = threads.filter((thread) => thread.status === 'new').length;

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
