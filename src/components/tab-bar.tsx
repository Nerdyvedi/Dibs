import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Border, Colors, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';

/**
 * Navigation bar, in the shape LinkedIn uses: a quiet white strip, glyph above
 * label, and the current section marked with a rule beneath it rather than a
 * filled shape.
 *
 * The earlier version painted the whole bar mustard with raised white tabs.
 * That competed with the page for attention on every screen — navigation is
 * furniture, and should recede once you know where you are. The brand now
 * lives in the wordmark and in the content, not in the chrome.
 */

/** Glyph per route. Emoji rather than an icon font: the icon libraries need
 *  native font linking, which would cost Expo Go support. */
const GLYPHS: Record<string, string> = {
  index: '🔍',
  messages: '💬',
  profile: '🙂',
};

type TabBarProps = BottomTabBarProps & {
  /** Per-area overrides — the host area's "index" is a dashboard, not search. */
  glyphs?: Record<string, string>;
};

export function TabBar({ state, descriptors, navigation, glyphs }: TabBarProps) {
  const insets = useSafeAreaInsets();
  const isWide = useIsWide();

  // A screen marked `href: null` is reachable by navigation but is not a tab.
  // The navigator keeps it in state regardless, so a custom tab bar has to
  // filter it out — otherwise routes like listing/[id] appear as tabs.
  const activeKey = state.routes[state.index]?.key;
  const routes = state.routes.filter(
    (route) => (descriptors[route.key].options as { href?: unknown }).href !== null,
  );

  return (
    <View
      style={[
        styles.bar,
        isWide
          ? { paddingTop: insets.top + Spacing.sm, borderBottomWidth: 1 }
          : { paddingBottom: insets.bottom || Spacing.sm, borderTopWidth: 1 },
      ]}>
      <View style={[styles.inner, isWide && styles.innerWide]}>
        {isWide && (
          <Text variant="spaceName" style={styles.wordmark}>
            <Text variant="spaceName" color={Colors.brand}>
              ●
            </Text>{' '}
            Common Grounds
          </Text>
        )}

        <View style={styles.tabs}>
          {routes.map((route) => {
            const { options } = descriptors[route.key];
            const label = String(options.title ?? route.name);
            const focused = route.key === activeKey;
            const badge = options.tabBarBadge;

            return (
              <Pressable
                key={route.key}
                accessibilityRole="button"
                accessibilityState={{ selected: focused }}
                accessibilityLabel={label}
                onPress={() => {
                  const event = navigation.emit({
                    type: 'tabPress',
                    target: route.key,
                    canPreventDefault: true,
                  });
                  if (!focused && !event.defaultPrevented) {
                    navigation.navigate(route.name, route.params);
                  }
                }}
                style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
                <View>
                  <RNText style={[styles.glyph, !focused && styles.glyphMuted]}>
                    {glyphs?.[route.name] ?? GLYPHS[route.name] ?? '•'}
                  </RNText>
                  {badge != null && (
                    <View style={styles.badge}>
                      <Text variant="label" color={Colors.surface} style={styles.badgeText}>
                        {String(badge)}
                      </Text>
                    </View>
                  )}
                </View>

                <Text variant="label" color={focused ? Colors.ink : Colors.inkMuted} style={styles.label}>
                  {label}
                </Text>

                {/* The active rule sits inside the tab so it tracks its width. */}
                <View style={[styles.rule, focused && styles.ruleActive]} />
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderColor: '#E5DED4',
  },
  inner: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  innerWide: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xl,
    paddingHorizontal: Spacing.lg,
  },
  wordmark: {
    fontSize: 19,
  },
  tabs: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'center',
    gap: Spacing.xs,
  },
  tab: {
    alignItems: 'center',
    minWidth: 76,
    paddingTop: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    gap: 1,
  },
  pressed: {
    opacity: 0.6,
  },
  glyph: {
    fontSize: 19,
    lineHeight: 24,
    textAlign: 'center',
  },
  // Unfocused glyphs are desaturated so the active one reads first.
  glyphMuted: {
    opacity: 0.55,
  },
  label: {
    fontSize: 12,
    lineHeight: 16,
  },
  rule: {
    height: 2,
    alignSelf: 'stretch',
    marginTop: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: 'transparent',
  },
  ruleActive: {
    backgroundColor: Colors.ink,
  },
  badge: {
    position: 'absolute',
    top: -4,
    right: -12,
    minWidth: 18,
    height: 18,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
    borderWidth: Border.width,
    borderColor: Colors.surface,
  },
  badgeText: {
    fontSize: 10,
    lineHeight: 13,
  },
});
