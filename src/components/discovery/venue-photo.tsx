import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { venuePhoto } from '@/data/venues';
import type { Venue } from '@/lib/venues';

const MARK = require('@/assets/brand/dibs-mark.webp');

/**
 * The venue's own supplied photograph, cropped to fill the frame without
 * stretching. If it is missing or fails to load, a neutral placeholder takes
 * its place — never a photo of somewhere else.
 */
export function VenuePhoto({
  venue,
  aspectRatio,
  style,
  zoom = false,
}: {
  venue: Pick<Venue, 'id' | 'name'>;
  aspectRatio: number;
  style?: StyleProp<ViewStyle>;
  /** A slight enlargement, for the card's hover state. */
  zoom?: boolean;
}) {
  const source = venuePhoto(venue.id);
  const [failed, setFailed] = useState(false);
  // Passed as both: expo-image's web build only copies accessibilityLabel
  // onto the <img> alt for a loaded image.
  const description = `${venue.name} — reference photograph`;
  const showPhoto = Boolean(source) && !failed;

  return (
    <View style={[styles.frame, { aspectRatio }, style]}>
      {showPhoto ? (
        <Image
          source={source}
          alt={description}
          accessibilityLabel={description}
          contentFit="cover"
          transition={120}
          onError={() => setFailed(true)}
          style={[StyleSheet.absoluteFill, zoom && styles.zoom]}
        />
      ) : (
        <View style={styles.placeholder}>
          <View style={styles.emblem}>
            <Image source={MARK} alt="" contentFit="contain" style={styles.mark} />
          </View>
          <Text style={styles.placeholderText}>Photo coming soon</Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: {
    width: '100%',
    overflow: 'hidden',
    backgroundColor: D.soft,
  },
  zoom: {
    transform: [{ scale: 1.025 }],
  },
  placeholder: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    backgroundColor: '#efeeeb',
  },
  emblem: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  mark: {
    width: 100,
    height: 100 * (122 / 260),
  },
  placeholderText: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    color: '#77756f',
  },
});
