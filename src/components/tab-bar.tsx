import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';

/**
 * Mustard nav bar with white "folder" tabs, mirroring the desktop mockup's
 * header but anchored to the bottom for phones.
 */
export function TabBar({ state, descriptors, navigation }: BottomTabBarProps) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.bar, { paddingBottom: insets.bottom || Spacing.md }]}>
      {state.routes.map((route, index) => {
        const { options } = descriptors[route.key];
        const label = options.title ?? route.name;
        const focused = state.index === index;
        const badge = options.tabBarBadge;

        return (
          <Pressable
            key={route.key}
            accessibilityRole="button"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={String(label)}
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
            style={({ pressed }) => [
              styles.tab,
              focused && styles.tabActive,
              pressed && styles.pressed,
            ]}>
            <Text variant="label" color={Colors.ink}>
              {String(label)}
            </Text>
            {badge != null && (
              <View style={styles.badge}>
                <Text variant="label" color={Colors.surface} style={styles.badgeText}>
                  {String(badge)}
                </Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    paddingTop: Spacing.md,
    paddingHorizontal: Spacing.md,
    backgroundColor: Colors.brand,
    borderTopWidth: Border.width,
    borderTopColor: Border.color,
  },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: 'transparent',
  },
  tabActive: {
    backgroundColor: Colors.surface,
    borderColor: Border.color,
    ...hardShadow(3),
  },
  pressed: {
    opacity: 0.7,
  },
  badge: {
    minWidth: 20,
    height: 20,
    paddingHorizontal: 5,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
    borderWidth: 1.5,
    borderColor: Border.color,
  },
  badgeText: {
    fontSize: 11,
    lineHeight: 14,
  },
});
