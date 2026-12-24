import { useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import { DISCOVERY_MAX_WIDTH, useDiscoveryLayout } from '@/constants/discovery';

/**
 * Cards in evenly sized columns, the same arrangement as the venue grid on
 * Explore: four on a wide desktop, three on a smaller one, two below that.
 * `maxColumns` narrows it for pages with a narrower column of content.
 */
export function CardGrid<T>({
  items,
  keyOf,
  renderItem,
  accessibilityLabel,
  maxColumns = 4,
  minColumns = 1,
}: {
  items: T[];
  keyOf: (item: T) => string;
  renderItem: (item: T, compact: boolean) => ReactNode;
  accessibilityLabel: string;
  maxColumns?: number;
  /** One column on a phone reads better for wide, text-led cards. */
  minColumns?: number;
}) {
  const layout = useDiscoveryLayout();
  const { columnGap, rowGap, gutter, isPhone } = layout;
  const columns = Math.max(
    isPhone ? minColumns : Math.min(layout.columns, maxColumns),
    1,
  );

  const [measured, setMeasured] = useState<number | null>(null);
  const available = measured ?? Math.min(layout.width, DISCOVERY_MAX_WIDTH) - gutter * 2;
  const cardWidth = Math.floor((available - columnGap * (columns - 1)) / columns);

  return (
    <View
      role="list"
      aria-label={accessibilityLabel}
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={[styles.grid, { columnGap, rowGap }]}>
      {items.map((item) => (
        <View key={keyOf(item)} role="listitem" style={{ width: cardWidth }}>
          {renderItem(item, isPhone)}
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'stretch',
  },
});
