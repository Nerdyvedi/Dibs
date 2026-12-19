import {
  Fraunces_700Bold,
  Fraunces_700Bold_Italic,
  Fraunces_900Black,
} from '@expo-google-fonts/fraunces';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
} from '@expo-google-fonts/inter';
import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname } from 'expo-router';
import Head from 'expo-router/head';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';

import { Colors, Fonts } from '@/constants/theme';
import { useUserProfile } from '@/hooks/use-user-profile';
import { isAdminHost } from '@/lib/admin';
import { AuthProvider, useAuth } from '@/state/auth';
import { DiscoveryProvider } from '@/state/discovery';
import { FavouritesProvider } from '@/state/favourites';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Fraunces_700Bold,
    Fraunces_700Bold_Italic,
    Fraunces_900Black,
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  return (
    <>
      <SiteIcon />
      {fontsLoaded || fontError ? <App /> : null}
    </>
  );
}

/**
 * The tab icon, linked under its own name rather than /favicon.ico. Browsers
 * keep favicons in a cache of their own, keyed by address, that largely
 * ignores the server's cache headers: after the icon changed, browsers that
 * had seen the old one at /favicon.ico kept showing it. A new address has
 * nothing cached against it. If the icon changes again, give the new file a
 * new name too and point this at it.
 *
 * public/favicon.ico holds the same tile for anything that asks for the
 * conventional address without reading the page.
 */
function SiteIcon() {
  return (
    <Head>
      <link rel="icon" type="image/png" href="/favicon-dibs.png" />
    </Head>
  );
}

function App() {
  return (
    <AuthProvider>
      <FavouritesProvider>
        {/* The sign-in prompt, toasts and the Explore reset, shared by the
            discovery screens and the header around them. */}
        <DiscoveryProvider>
          <StatusBar style="dark" />
          <RootNavigator />
        </DiscoveryProvider>
      </FavouritesProvider>
    </AuthProvider>
  );
}

function RootNavigator() {
  const { user, initializing } = useAuth();
  const { data: profile, loading: loadingProfile } = useUserProfile(user?.uid);
  const pathname = usePathname();
  const inAdmin = pathname === '/admin' || pathname.startsWith('/admin/');

  // Hosts open the app on the hosting side. Only on the first load of a
  // session — after that, switching to browsing has to stick. Never from the
  // admin portal, which is its own place.
  const hasLanded = useRef(false);
  const isHost = profile?.role === 'host' || profile?.role === 'both';
  const shouldLandOnHosting =
    Boolean(user) && !loadingProfile && isHost && !hasLanded.current && !inAdmin;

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

  // admin.godibz.com serves the same build as the public site; there it
  // opens the admin portal. Sign-in links still finish at /auth/finish.
  if (isAdminHost() && !inAdmin && !pathname.startsWith('/auth/finish')) {
    return <Redirect href="/admin" />;
  }

  if (shouldLandOnHosting) {
    return <Redirect href="/host" />;
  }

  return (
    <Stack
      screenOptions={{
        contentStyle: { backgroundColor: Colors.background },
        headerStyle: { backgroundColor: Colors.background },
        headerTintColor: Colors.ink,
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
      {/* Where an emailed sign-in link lands. Public by necessity. */}
      <Stack.Screen name="auth/finish" options={{ headerShown: false }} />
      {/* A venue owner's invitation. Public: it is how they first arrive. */}
      <Stack.Screen name="invite/[token]" options={{ headerShown: false }} />
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      {/* Hosting mode: same account, its own header. Guards its private pages. */}
      <Stack.Screen name="hosting" options={{ headerShown: false }} />
      <Stack.Screen name="space/[id]" options={{ title: 'Space' }} />
      <Stack.Screen name="event/[id]" options={{ title: 'Event' }} />
      <Stack.Screen name="events" options={{ title: 'What’s on' }} />
      <Stack.Screen name="plan" options={{ title: 'Plan your event' }} />
      <Stack.Screen name="help" options={{ title: 'Help centre' }} />
      <Stack.Screen name="about" options={{ title: 'About Dibs' }} />
      <Stack.Screen name="contact" options={{ title: 'Contact' }} />
      <Stack.Screen name="privacy" options={{ title: 'Privacy' }} />
      <Stack.Screen name="terms" options={{ title: 'Terms' }} />
      <Stack.Screen name="concierge/index" options={{ title: 'Your requests' }} />
      <Stack.Screen name="concierge/[id]" options={{ title: 'Your request' }} />
      <Stack.Screen name="team/index" options={{ title: 'Team console' }} />
      <Stack.Screen name="team/[id]" options={{ title: 'Request' }} />
      <Stack.Screen name="team/invitations" options={{ title: 'Venue invitations' }} />
      <Stack.Screen name="refer" options={{ title: 'Refer a venue' }} />
      {/*
        The internal admin portal (admin.godibz.com), linked from nowhere on
        the site. Its own sign-in screen; every request it makes is checked
        against the admin allowlist by the server.
      */}
      <Stack.Screen name="admin" options={{ headerShown: false }} />
      {/*
        Its own space, with no tab bar: a flow you finish or leave. Public,
        because the first screen is the pitch — an account is asked for when
        someone starts filling it in, not to read what it involves.
      */}
      <Stack.Screen name="list-your-space" options={{ headerShown: false }} />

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
