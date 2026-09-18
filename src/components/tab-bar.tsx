import type { BottomTabBarProps } from 'expo-router/js-tabs';
import type { ReactNode } from 'react';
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
  /**
   * A rendered glyph for a tab, where an emoji will not do — the account tab
   * shows the person's own avatar rather than a generic face.
   */
  glyphNodes?: Record<string, ReactNode>;
  /**
   * The top-right cluster. Passed in rather than built here because it is not
   * the same on both sides of the product: the hosting area has no reason to
   * advertise offering a space to someone who already has.
   */
  actions?: ReactNode;
};

export function TabBar({
  state,
  descriptors,
  navigation,
  glyphs,
  glyphNodes,
  actions,
}: TabBarProps) {
  const insets = useSafeAreaInsets();
  const isWide = useIsWide();

  /**
   * A screen marked `href: null` is reachable by navigation but is not a tab.
   * expo-router does not pass `href` down — it rewrites the option into
   * `tabBarItemStyle: { display: 'none' }`, which the stock tab bar honours.
   * A custom bar has to read the same signal, or routes like listing/[id] and
   * onboarding show up as tabs.
   */
  const activeKey = state.routes[state.index]?.key;
  const routes = state.routes.filter((route) => {
    const { tabBarItemStyle } = descriptors[route.key].options;
    return StyleSheet.flatten(tabBarItemStyle)?.display !== 'none';
  });

  /**
   * One tab is not a choice, so there is nothing to navigate. Signed out, the
   * organizer side is down to a single tab and the bar becomes what it should
   * be at that point: a wordmark and a way in.
   */
  const showTabs = routes.length > 1;

  return (
    <View style={[styles.bar, { paddingTop: insets.top + Spacing.sm }]}>
      <View style={[styles.inner, isWide && styles.innerWide]}>
        {/* The whole bar on a wide screen; the first of two rows on a phone. */}
        <View style={[styles.brandRow, isWide && styles.brandRowWide]}>
          <Text variant="spaceName" style={styles.wordmark}>
            <Text variant="spaceName" color={Colors.brand}>
              ●
            </Text>{' '}
            The Space Fix
          </Text>
          {!isWide && actions}
        </View>

        {showTabs && (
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
                  <View style={!focused && styles.glyphMuted}>
                    {glyphNodes?.[route.name] ?? (
                      <RNText style={styles.glyph}>
                        {glyphs?.[route.name] ?? GLYPHS[route.name] ?? '•'}
                      </RNText>
                    )}
                    {badge != null && (
                      <View style={styles.badge}>
                        <Text variant="label" color={Colors.surface} style={styles.badgeText}>
                          {String(badge)}
                        </Text>
                      </View>
                    )}
                  </View>

                  <Text
                    variant="label"
                    color={focused ? Colors.ink : Colors.inkMuted}
                    style={styles.label}>
                    {label}
                  </Text>

                  {/* The active rule sits inside the tab so it tracks its width. */}
                  <View style={[styles.rule, focused && styles.ruleActive]} />
                </Pressable>
              );
            })}
          </View>
        )}

        {isWide && actions}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    paddingBottom: Spacing.xs,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.surface,
    borderBottomWidth: 1,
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
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  // On a wide screen this is one of three things in a row, so it stops
  // stretching and simply wraps the wordmark.
  brandRowWide: {
    paddingBottom: 0,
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
