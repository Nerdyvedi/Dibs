import { Tabs } from 'expo-router/js-tabs';

import { TabBar } from '@/components/tab-bar';
import { THREADS } from '@/data/mock';

export default function TabsLayout() {
  const unread = THREADS.filter((thread) => thread.status === 'new').length;

  return (
    <Tabs screenOptions={{ headerShown: false }} tabBar={(props) => <TabBar {...props} />}>
      <Tabs.Screen name="index" options={{ title: 'Spaces' }} />
      <Tabs.Screen
        name="messages"
        options={{ title: 'Messages', tabBarBadge: unread || undefined }}
      />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
