import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';

import { D, DFonts } from '@/constants/discovery';
import { venuePhoto } from '@/data/venues';
import { coverImage } from '@/lib/listing-model';
import type { Venue, VenueImage } from '@/lib/venues';

const MARK = require('@/assets/brand/dibs-mark.webp');

/** The image to load for one gallery entry, if there is one. */
export function imageSource(venueId: string, image: VenueImage | null) {
  if (!image) return undefined;
  return image.kind === 'upload' ? { uri: image.url } : venuePhoto(venueId);
}

/**
 * The venue's cover photograph — its owner's, once claimed, else the one
 * supplied with the listing — cropped to fill the frame without stretching.
 * If it is missing or fails to load, a neutral placeholder takes its place —
 * never a photo of somewhere else.
 */
export function VenuePhoto({
  venue,
  aspectRatio,
  style,
  zoom = false,
  image,
}: {
  venue: Pick<Venue, 'id' | 'name' | 'gallery'>;
  aspectRatio: number;
  style?: StyleProp<ViewStyle>;
  /** A slight enlargement, for the card's hover state. */
  zoom?: boolean;
  /** A particular gallery photo rather than the cover. */
  image?: VenueImage | null;
}) {
  const shown = image === undefined ? coverImage(venue) : image;
  const source = imageSource(venue.id, shown);
  // Remembered per photo, so a new cover gets its own chance to load.
  const key = shown?.kind === 'upload' ? shown.url : `${venue.id}:reference`;
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const failed = failedKey === key;
  // Passed as both: expo-image's web build only copies accessibilityLabel
  // onto the <img> alt for a loaded image.
  const description =
    shown?.kind === 'upload' ? `${venue.name} — photograph` : `${venue.name} — reference photograph`;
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
          onError={() => setFailedKey(key)}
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
