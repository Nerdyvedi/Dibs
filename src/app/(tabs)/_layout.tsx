import { useRouter } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';

import { HeaderActions } from '@/components/header-menu';
import { TabBar } from '@/components/tab-bar';
import { useAuth } from '@/state/auth';

export default function TabsLayout() {
  const router = useRouter();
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
      tabBar={(props) => (
        <TabBar
          {...props}
          actions={<HeaderActions hideOfferLink />}
          links={[
            // A section of the homepage rather than a page of its own.
            { label: 'How it works', onPress: () => router.push('/?section=how') },
            { label: 'For space owners', onPress: () => router.push('/list-your-space') },
          ]}
        />
      )}>
      {/* The homepage, reached from the wordmark rather than a tab. */}
      <Tabs.Screen name="index" options={{ title: 'Home', href: null }} />
      <Tabs.Screen name="spaces" options={{ title: 'Explore spaces' }} />
      {/*
        Nothing here for someone signed out: no conversations, and no profile.
        Signing in was a tab titled "Sign in", which spent the most prominent
        row on the screen on a chore — nobody opens a marketplace in order to
        log in. It lives in the header menu now, and still interrupts anyone
        who tries to do something that actually needs an account.
      */}
      <Tabs.Protected guard={!!user}>
        {/*
          Reachable, but not a tab: it lives in the header menu, which also
          carries the unread count. The centre row is for exploring.
        */}
        <Tabs.Screen name="messages" options={{ title: 'Messages', href: null }} />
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
