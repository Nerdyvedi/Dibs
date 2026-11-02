import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Art, ArtMaxWidth, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useAuth } from '@/state/auth';

/**
 * The Artful header.
 *
 * A gallery's chrome: hairline rule, serif wordmark, plain text links,
 * no fills. The Dibs bar puts a glyph above every label and marks the
 * current section with a rule; this one just weights the active link,
 * because four words across the top of a white page need no decoration
 * to be legible.
 *
 * Built on the tab navigator's own props so the active state comes from
 * the router rather than from guessing at the URL.
 */
export function ArtNav({ state, descriptors, navigation }: BottomTabBarProps) {
  const router = useRouter();
  const isWide = useIsWide();
  const { user } = useAuth();

  /**
   * A screen marked `href: null` is reachable but is not a nav item.
   * expo-router does not pass `href` down — it rewrites the option into
   * `tabBarItemStyle: { display: 'none' }`, so a custom bar has to read
   * that instead. Checking for `href` directly silently matches nothing,
   * which is how `spaces` ended up in the header.
   */
  const visible = state.routes.filter((route) => {
    const { tabBarItemStyle } = descriptors[route.key].options;
    return StyleSheet.flatten(tabBarItemStyle)?.display !== 'none';
  });

  return (
    <View style={styles.bar}>
      <View style={[styles.inner, !isWide && styles.innerNarrow]}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Artful home"
          onPress={() => router.push('/')}
          hitSlop={8}>
          <RNText style={styles.wordmark}>Artful</RNText>
        </Pressable>

        <View style={styles.links}>
          {visible.map((route) => {
            const { options } = descriptors[route.key];
            const label = options.title ?? route.name;
            const active = state.routes[state.index]?.key === route.key;

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                hitSlop={6}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!active && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                }}>
                <RNText style={[styles.link, active && styles.linkActive]}>{label}</RNText>
              </Pressable>
            );
          })}

          {/*
            Not a tab: selling is a flow you finish and leave, not a
            section you browse. It sits in the nav because the mockup
            puts it there, and because an artist arriving cold needs it
            to be the second thing they see.
          */}
          <Pressable
            accessibilityRole="button"
            hitSlop={6}
            onPress={() => router.push('/sell')}>
            <RNText style={styles.link}>Sell Art</RNText>
          </Pressable>
        </View>

        <View style={styles.actions}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={user ? 'Your profile' : 'Sign in'}
            hitSlop={8}
            onPress={() => router.push(user ? '/profile' : '/sign-in')}>
            <View style={styles.avatar}>
              <RNText style={styles.avatarLetter}>
                {user?.displayName?.trim()?.[0]?.toUpperCase() ?? '·'}
              </RNText>
            </View>
          </Pressable>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    backgroundColor: Art.surface,
    borderBottomWidth: 1,
    borderBottomColor: Art.line,
  },
  inner: {
    width: '100%',
    maxWidth: ArtMaxWidth,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: ArtSpacing.xl,
    paddingHorizontal: ArtSpacing.xl,
    paddingVertical: ArtSpacing.lg,
  },
  innerNarrow: {
    paddingHorizontal: ArtSpacing.lg,
    gap: ArtSpacing.lg,
  },
  wordmark: {
    fontFamily: Fonts.displayBold,
    fontSize: 22,
    color: Art.ink,
    letterSpacing: -0.3,
  },
  links: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: ArtSpacing.xl,
    flexWrap: 'wrap',
  },
  link: {
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Art.inkMuted,
  },
  linkActive: {
    color: Art.ink,
    fontFamily: Fonts.bodySemiBold,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: ArtSpacing.md,
  },
  avatar: {
    width: 32,
    height: 32,
    borderRadius: ArtRadii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Art.surfaceMuted,
    borderWidth: 1,
    borderColor: Art.line,
  },
  avatarLetter: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    color: Art.inkMuted,
  },
});
