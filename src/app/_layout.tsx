import { Fraunces_700Bold, Fraunces_900Black } from '@expo-google-fonts/fraunces';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Redirect, Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';

import { Art } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { useUserProfile } from '@/hooks/use-user-profile';
import { AuthProvider, useAuth } from '@/state/auth';
import { FavouritesProvider } from '@/state/favourites';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_700Bold,
    Fraunces_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  if (!fontsLoaded && !fontError) {
    return null;
  }

  return (
    <AuthProvider>
      <FavouritesProvider>
        <StatusBar style="dark" />
        <RootNavigator />
      </FavouritesProvider>
    </AuthProvider>
  );
}

function RootNavigator() {
  const { user, initializing } = useAuth();
  const { data: profile, loading: loadingProfile } = useUserProfile(user?.uid);

  // Hosts open the app on the hosting side. Only on the first load of a
  // session — after that, switching to browsing has to stick.
  const hasLanded = useRef(false);
  const isHost = profile?.role === 'host' || profile?.role === 'both';
  const shouldLandOnHosting = Boolean(user) && !loadingProfile && isHost && !hasLanded.current;

  useEffect(() => {
    if (user && !loadingProfile) {
      hasLanded.current = true;
    }
    if (!user) {
      hasLanded.current = false;
    }
  }, [user, loadingProfile]);

  useEffect(() => {
    // Hold the splash until the persisted session is restored, so a signed-in
    // user never sees the sign-in screen flash past on launch.
    if (!initializing) {
      SplashScreen.hideAsync();
    }
  }, [initializing]);

  if (initializing) {
    return null;
  }

  if (shouldLandOnHosting) {
    return <Redirect href="/host" />;
  }

  return (
    <Stack
      screenOptions={{
        // Artful, not Dibs: this is the colour behind every screen on
        // this branch, including the moment before one paints.
        contentStyle: { backgroundColor: Art.background },
        headerStyle: { backgroundColor: Art.background },
        headerTintColor: Art.ink,
        headerTitleStyle: { fontFamily: Fonts.displayBold, fontSize: 17 },
        headerShadowVisible: false,
      }}>
      {/*
        Browsing is open. Venues and events are the things people share links
        to, and a link that opens onto a sign-in wall cannot be how anyone
        arrives. An account is asked for at the moment it is actually needed —
        claiming a place, requesting a venue, messaging — which is late enough
        that the person has already seen what they would be signing up for.
      */}
      <Stack.Screen name="sign-in" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="space/[id]" options={{ title: 'Space' }} />
      <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
      <Stack.Screen name="events" options={{ title: 'What’s on' }} />
      <Stack.Screen name="plan" options={{ title: 'Plan your event' }} />
      <Stack.Screen name="help" options={{ title: 'Help centre' }} />
      <Stack.Screen name="refer" options={{ title: 'Refer a venue' }} />
      {/*
        Its own space, with no tab bar: a flow you finish or leave. Public,
        because the first screen is the pitch — an account is asked for when
        someone starts filling it in, not to read what it involves.
      */}
      <Stack.Screen name="list-your-space" options={{ headerShown: false }} />

      {/* A work up for auction, and the form for putting one up. Both public
          for the same reason as a listing: nobody bids on what they cannot
          see, and an account is asked for at the point of bidding or posting,
          not for looking. */}
      {/* No stack header: the Artful page draws its own breadcrumb, and the
          Dibs header bar is cream, which breaks the gallery look the moment
          it appears above a white page. */}
      <Stack.Screen name="lot/[id]" options={{ headerShown: false }} />
      <Stack.Screen name="sell" options={{ headerShown: false }} />
      <Stack.Screen name="request-to-bid" options={{ headerShown: false }} />
      <Stack.Screen name="admin" options={{ headerShown: false }} />
      <Stack.Screen name="account" options={{ headerShown: false }} />

      {/* Everything that is about a person, or about their own things. */}
      <Stack.Protected guard={!!user}>
        <Stack.Screen name="host" options={{ headerShown: false }} />
        <Stack.Screen name="thread/[id]" options={{ title: 'Conversation' }} />
        <Stack.Screen name="user/[uid]" options={{ title: 'Profile' }} />
        <Stack.Screen name="request/[spaceId]" options={{ title: 'Request' }} />
      </Stack.Protected>
    </Stack>
  );
}
