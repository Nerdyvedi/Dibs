import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';
import type { LatLng } from '@/lib/geocode';

export type PinMapProps = {
  value: LatLng | null;
  onChange: (next: LatLng) => void;
  center?: LatLng | null;
  height?: number;
};

/**
 * Native placeholder. The web version is a Leaflet map, which needs the DOM;
 * a phone would need react-native-maps and a development build, and listing a
 * space is a laptop job for now.
 *
 * It says so rather than rendering an empty box, and the typed address either
 * side of it is still enough to find the place.
 */
export function PinMap({ height = 120 }: PinMapProps) {
  return (
    <View style={[styles.placeholder, { height }]}>
      <Text variant="caption">
        Dropping a pin needs a browser for now. The address above is enough to find you.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  placeholder: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
});
