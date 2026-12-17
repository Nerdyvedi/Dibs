import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { DISCOVERY_MAX_WIDTH, useDiscoveryLayout } from '@/constants/discovery';
import type { Venue } from '@/lib/venues';

import { VenueCard } from './venue-card';

/**
 * Venue cards in evenly sized columns: four on a wide desktop, three on a
 * smaller one, two on tablets and phones. Cards in a row share a height, so
 * names, photos and footers line up across it.
 */
export function VenueGrid({
  venues,
  onOpen,
}: {
  venues: Venue[];
  onOpen: (venue: Venue) => void;
}) {
  const layout = useDiscoveryLayout();
  const { columns, columnGap, rowGap, gutter, isPhone, photoAspect } = layout;

  // Measured, so the scrollbar and the max width are both accounted for; the
  // estimate only covers the first frame.
  const [measured, setMeasured] = useState<number | null>(null);
  const available =
    measured ?? Math.min(layout.width, DISCOVERY_MAX_WIDTH) - gutter * 2;
  const cardWidth = Math.floor((available - columnGap * (columns - 1)) / columns);

  return (
    <View
      role="list"
      aria-label="Venue listings"
      onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
      style={[styles.grid, { columnGap, rowGap }]}>
      {venues.map((venue) => (
        <View key={venue.id} role="listitem" style={{ width: cardWidth }}>
          <VenueCard
            venue={venue}
            photoAspect={photoAspect}
            compact={isPhone}
            onOpen={onOpen}
          />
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
