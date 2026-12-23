import { Image, type ImageSource } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import {
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type ViewStyle,
} from 'react-native';

import { BP, D, DFonts } from '@/constants/discovery';
import { venuePhoto } from '@/data/venues';
import type { Venue, VenueImage } from '@/lib/venues';

import { imageSource, VenuePhoto } from './venue-photo';

/** One photo as the gallery shows it, whatever it came from. */
export type GalleryPhoto = {
  key: string;
  source: ImageSource | undefined;
  /** Read out to assistive technology and used as the image's alt text. */
  label: string;
};

/**
 * The venue's photographs in order, cover first: the owner's or the team's
 * gallery, or the bundled reference photograph for a venue that has none of
 * its own. A reference entry for a venue with no bundled photo is dropped
 * rather than shown as a blank.
 */
export function venueGalleryImages(venue: Pick<Venue, 'id' | 'gallery'>): VenueImage[] {
  const images = venue.gallery ?? [{ kind: 'reference' }];
  return images.filter((image) => image.kind === 'upload' || Boolean(venuePhoto(venue.id)));
}

export function galleryPhotos(venue: Pick<Venue, 'id' | 'name' | 'gallery'>): GalleryPhoto[] {
  const images = venueGalleryImages(venue);
  return images.map((image, index) => ({
    key: image.kind === 'upload' ? image.path : 'reference',
    source: imageSource(venue.id, image),
    label: `${venue.name}, photo ${index + 1} of ${images.length}`,
  }));
}

// ——— The venue page's header ——————————————————————————————————

/**
 * The photographs at the top of a venue's page.
 *
 * Wider screens get a large cover beside up to four smaller photos, with
 * "Show all photos" to open the full-screen viewer. Phones get a carousel
 * to swipe through, with a counter. One photo is just that photo, and none
 * is the usual placeholder.
 */
export function VenueGallery({
  venue,
  variant = 'dialog',
}: {
  venue: Venue;
  /**
   * 'dialog' runs to the panel's edges; 'page' sits inside the page's
   * margins, flush with the text below it, its corners rounded.
   */
  variant?: 'dialog' | 'page';
}) {
  const { width } = useWindowDimensions();
  const isPhone = width < BP.phone;
  const photos = galleryPhotos(venue);
  const [open, setOpen] = useState<number | null>(null);

  let header: React.ReactNode;
  if (photos.length <= 1) {
    header = (
      <PhotoButton
        label={photos.length === 1 ? `Open ${photos[0].label}` : undefined}
        onPress={photos.length === 1 ? () => setOpen(0) : undefined}>
        <VenuePhoto venue={venue} aspectRatio={isPhone ? 1.5 : 2} />
      </PhotoButton>
    );
  } else if (isPhone) {
    header = <PhoneCarousel photos={photos} onOpen={setOpen} />;
  } else {
    header = <DesktopMosaic photos={photos} onOpen={setOpen} flush={variant === 'page'} />;
  }

  return (
    <View>
      {variant === 'page' ? <View style={styles.pageFrame}>{header}</View> : header}
      <PhotoViewer photos={photos} index={open} onChange={setOpen} />
    </View>
  );
}

function PhotoButton({
  label,
  onPress,
  style,
  children,
}: {
  label?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
  children: React.ReactNode;
}) {
  // Hover is tracked by hand: Pressable's style callback reports it only
  // under the react-native-web types, which CI's type check doesn't load.
  const [hovered, setHovered] = useState(false);
  if (!onPress) return <View style={style}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.photoButton,
        style,
        (hovered || pressed) && styles.photoButtonHover,
      ]}>
      {children}
    </Pressable>
  );
}

function Tile({
  photo,
  onPress,
  style,
}: {
  photo: GalleryPhoto;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  return (
    <PhotoButton label={`Open ${photo.label}`} onPress={onPress} style={[styles.tile, style]}>
      <GalleryImage photo={photo} fit="cover" />
    </PhotoButton>
  );
}

/** A photo that fills its box, falling back to the soft placeholder colour. */
function GalleryImage({ photo, fit }: { photo: GalleryPhoto; fit: 'cover' | 'contain' }) {
  return (
    <Image
      source={photo.source}
      alt={photo.label}
      accessibilityLabel={photo.label}
      contentFit={fit}
      transition={120}
      style={StyleSheet.absoluteFill}
    />
  );
}

/**
 * Cover on the left, the next photos on the right: one or two stacked, three
 * as one over two, four as a two-by-two grid.
 */
function DesktopMosaic({
  photos,
  onOpen,
  flush = false,
}: {
  photos: GalleryPhoto[];
  onOpen: (index: number) => void;
  /** No inset from the edges: on a page, where the margins are the page's. */
  flush?: boolean;
}) {
  const [showAllHovered, setShowAllHovered] = useState(false);
  const extras = photos.slice(1, 5);
  const rows: number[][] =
    extras.length === 4
      ? [
          [1, 2],
          [3, 4],
        ]
      : extras.length === 3
        ? [[1], [2, 3]]
        : extras.map((_, i) => [i + 1]);

  return (
    <View style={[styles.mosaic, flush && styles.mosaicFlush]} role="group" aria-label="Photos">
      <Tile photo={photos[0]} onPress={() => onOpen(0)} style={styles.mosaicCover} />
      <View style={styles.mosaicSide}>
        {rows.map((row) => (
          <View key={row.join('-')} style={styles.mosaicRow}>
            {row.map((index) => (
              <Tile key={photos[index].key} photo={photos[index]} onPress={() => onOpen(index)} />
            ))}
          </View>
        ))}
      </View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Show all ${photos.length} photos`}
        onPress={() => onOpen(0)}
        onHoverIn={() => setShowAllHovered(true)}
        onHoverOut={() => setShowAllHovered(false)}
        style={({ pressed }) => [
          styles.showAll,
          flush && styles.showAllFlush,
          (showAllHovered || pressed) && styles.showAllHover,
        ]}>
        <GridGlyph />
        <Text style={styles.showAllText}>Show all photos</Text>
      </Pressable>
    </View>
  );
}

/** Nine dots, the usual mark for "see them all". */
function GridGlyph() {
  return (
    <View style={styles.glyph} aria-hidden>
      {Array.from({ length: 9 }, (_, i) => (
        <View key={i} style={styles.glyphDot} />
      ))}
    </View>
  );
}

function PhoneCarousel({
  photos,
  onOpen,
}: {
  photos: GalleryPhoto[];
  onOpen: (index: number) => void;
}) {
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);
  return (
    <View
      style={styles.carousel}
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
      role="group"
      aria-roledescription="carousel"
      aria-label="Photos">
      {width > 0 ? (
        <PagedPhotos
          photos={photos}
          index={index}
          onIndexChange={setIndex}
          width={width}
          height={width / 1.5}
          fit="cover"
          onPressPhoto={onOpen}
        />
      ) : null}
      <View style={styles.counter} pointerEvents="none">
        <Text style={styles.counterText} aria-live="polite">
          {index + 1} / {photos.length}
        </Text>
      </View>
    </View>
  );
}

// ——— Swiping ——————————————————————————————————————————————————

/**
 * Photos side by side, one page each: swiped with a finger or a trackpad,
 * or moved by whoever owns `index` (the viewer's arrow buttons and keys).
 */
function PagedPhotos({
  photos,
  index,
  onIndexChange,
  width,
  height,
  fit,
  onPressPhoto,
}: {
  photos: GalleryPhoto[];
  index: number;
  onIndexChange: (index: number) => void;
  width: number;
  height: number;
  fit: 'cover' | 'contain';
  onPressPhoto?: (index: number) => void;
}) {
  const scroller = useRef<ScrollView>(null);
  /** The page the scroll position is on, so an index we reported isn't scrolled to again. */
  const settled = useRef(index);

  useEffect(() => {
    if (settled.current === index) return;
    settled.current = index;
    scroller.current?.scrollTo({ x: index * width, animated: true });
  }, [index, width]);

  // A new width (rotation, resize) keeps the same photo in view.
  useEffect(() => {
    scroller.current?.scrollTo({ x: settled.current * width, animated: false });
  }, [width]);

  function onScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    const page = Math.round(event.nativeEvent.contentOffset.x / Math.max(width, 1));
    const clamped = Math.min(Math.max(page, 0), photos.length - 1);
    if (clamped !== settled.current) {
      settled.current = clamped;
      onIndexChange(clamped);
    }
  }

  return (
    <ScrollView
      ref={scroller}
      horizontal
      pagingEnabled
      showsHorizontalScrollIndicator={false}
      onScroll={onScroll}
      scrollEventThrottle={32}
      contentOffset={{ x: index * width, y: 0 }}
      style={{ width, height }}>
      {photos.map((photo, i) => (
        <View key={photo.key} style={{ width, height }}>
          {onPressPhoto ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Open ${photo.label}`}
              onPress={() => onPressPhoto(i)}
              style={StyleSheet.absoluteFill}>
              <GalleryImage photo={photo} fit={fit} />
            </Pressable>
          ) : (
            <GalleryImage photo={photo} fit={fit} />
          )}
        </View>
      ))}
    </ScrollView>
  );
}

// ——— Full screen ——————————————————————————————————————————————

/**
 * Every photo, full screen and uncropped, one at a time. Arrow buttons, the
 * arrow keys and swiping move between them; Escape, the close button and the
 * system back gesture close it. Used by the venue page and by the photo
 * editors' previews.
 */
export function PhotoViewer({
  photos,
  index,
  onChange,
}: {
  photos: GalleryPhoto[];
  /** The open photo, or null when the viewer is closed. */
  index: number | null;
  onChange: (index: number | null) => void;
}) {
  const { width, height } = useWindowDimensions();
  const [closeHovered, setCloseHovered] = useState(false);
  const isPhone = width < BP.phone;
  const open = index !== null && photos.length > 0;
  const current = open ? Math.min(index, photos.length - 1) : 0;
  const hasPrevious = current > 0;
  const hasNext = current < photos.length - 1;

  useEffect(() => {
    if (!open || Platform.OS !== 'web' || typeof window === 'undefined') return;
    function onKey(event: KeyboardEvent) {
      if (event.key === 'ArrowLeft' && current > 0) onChange(current - 1);
      else if (event.key === 'ArrowRight' && current < photos.length - 1) onChange(current + 1);
      // Escape is left to Modal, which closes only the topmost one, so the
      // venue dialog underneath stays open.
      else return;
      event.preventDefault();
    }
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [open, current, photos.length, onChange]);

  if (!open) return null;

  const topBar = 64;
  const thumbs = !isPhone && photos.length > 1 ? 92 : 0;
  const phoneArrows = isPhone && photos.length > 1 ? 56 : 0;
  const stageHeight = Math.max(
    200,
    height - topBar - thumbs - phoneArrows - 32,
  );

  return (
    <Modal visible transparent={false} animationType="fade" onRequestClose={() => onChange(null)}>
      <View style={styles.viewer} role="dialog" aria-modal aria-label="Photos">
        <View style={[styles.viewerTop, { height: topBar }]}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close photos"
            onPress={() => onChange(null)}
            hitSlop={8}
            onHoverIn={() => setCloseHovered(true)}
            onHoverOut={() => setCloseHovered(false)}
            style={({ pressed }) => [
              styles.viewerClose,
              (closeHovered || pressed) && styles.viewerControlHover,
            ]}>
            <Text style={styles.viewerCloseGlyph} aria-hidden>
              ×
            </Text>
            {!isPhone ? <Text style={styles.viewerCloseText}>Close</Text> : null}
          </Pressable>
          <Text style={styles.viewerCounter} aria-live="polite">
            {current + 1} / {photos.length}
          </Text>
          <View style={styles.viewerTopSpacer} />
        </View>

        <View style={[styles.stage, { height: stageHeight }]}>
          <PagedPhotos
            photos={photos}
            index={current}
            onIndexChange={onChange}
            width={width}
            height={stageHeight}
            fit="contain"
          />
          {!isPhone && hasPrevious ? (
            <Arrow direction="previous" onPress={() => onChange(current - 1)} />
          ) : null}
          {!isPhone && hasNext ? (
            <Arrow direction="next" onPress={() => onChange(current + 1)} />
          ) : null}
        </View>

        {isPhone && photos.length > 1 ? (
          <View style={styles.phoneArrows}>
            <Arrow direction="previous" inline disabled={!hasPrevious} onPress={() => onChange(current - 1)} />
            <Arrow direction="next" inline disabled={!hasNext} onPress={() => onChange(current + 1)} />
          </View>
        ) : null}

        {thumbs > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.thumbs}
            contentContainerStyle={styles.thumbsContent}>
            {photos.map((photo, i) => (
              <Pressable
                key={photo.key}
                accessibilityRole="button"
                accessibilityLabel={`Show ${photo.label}`}
                accessibilityState={{ selected: i === current }}
                onPress={() => onChange(i)}
                style={[styles.thumb, i === current && styles.thumbCurrent]}>
                <GalleryImage photo={photo} fit="cover" />
              </Pressable>
            ))}
          </ScrollView>
        ) : null}
      </View>
    </Modal>
  );
}

function Arrow({
  direction,
  onPress,
  inline = false,
  disabled = false,
}: {
  direction: 'previous' | 'next';
  onPress: () => void;
  inline?: boolean;
  disabled?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={direction === 'previous' ? 'Previous photo' : 'Next photo'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={8}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={({ pressed }) => [
        styles.arrow,
        !inline && (direction === 'previous' ? styles.arrowLeft : styles.arrowRight),
        (hovered || pressed) && styles.arrowHover,
        disabled && styles.arrowDisabled,
      ]}>
      <Text style={styles.arrowGlyph} aria-hidden>
        {direction === 'previous' ? '‹' : '›'}
      </Text>
    </Pressable>
  );
}

const VIEWER_BG = '#111111';

const styles = StyleSheet.create({
  photoButton: {
    overflow: 'hidden',
    cursor: 'pointer',
  },
  photoButtonHover: {
    opacity: 0.94,
  },
  tile: {
    flex: 1,
    backgroundColor: D.soft,
  },
  mosaic: {
    flexDirection: 'row',
    gap: 8,
    aspectRatio: 2,
    width: '100%',
    padding: 8,
    paddingBottom: 0,
  },
  mosaicFlush: {
    padding: 0,
  },
  pageFrame: {
    borderRadius: 16,
    overflow: 'hidden',
  },
  mosaicCover: {
    flex: 1,
    borderTopLeftRadius: 12,
    borderBottomLeftRadius: 12,
  },
  mosaicSide: {
    flex: 1,
    gap: 8,
    borderTopRightRadius: 12,
    borderBottomRightRadius: 12,
    overflow: 'hidden',
  },
  mosaicRow: {
    flex: 1,
    flexDirection: 'row',
    gap: 8,
  },
  showAll: {
    position: 'absolute',
    right: 22,
    bottom: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: D.ink,
    backgroundColor: '#fff',
  },
  showAllFlush: {
    right: 16,
    bottom: 16,
  },
  showAllHover: {
    backgroundColor: D.soft,
  },
  showAllText: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: D.ink,
  },
  glyph: {
    width: 12,
    height: 12,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 2,
  },
  glyphDot: {
    width: 2.6,
    height: 2.6,
    borderRadius: 1.3,
    backgroundColor: D.ink,
  },
  carousel: {
    width: '100%',
    aspectRatio: 1.5,
    backgroundColor: D.soft,
    overflow: 'hidden',
  },
  counter: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(25, 25, 25, 0.72)',
  },
  counterText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    color: '#fff',
  },
  viewer: {
    flex: 1,
    backgroundColor: VIEWER_BG,
  },
  viewerTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
  },
  viewerClose: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minWidth: 44,
    height: 40,
    paddingHorizontal: 10,
    borderRadius: 8,
  },
  viewerControlHover: {
    backgroundColor: 'rgba(255, 255, 255, 0.12)',
  },
  viewerCloseGlyph: {
    fontFamily: DFonts.regular,
    fontSize: 28,
    lineHeight: 30,
    color: '#fff',
  },
  viewerCloseText: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: '#fff',
  },
  viewerCounter: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: '#fff',
  },
  viewerTopSpacer: {
    minWidth: 44,
  },
  stage: {
    width: '100%',
    justifyContent: 'center',
  },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#fff',
  },
  arrowLeft: {
    position: 'absolute',
    left: 20,
  },
  arrowRight: {
    position: 'absolute',
    right: 20,
  },
  arrowHover: {
    backgroundColor: D.soft,
  },
  arrowDisabled: {
    opacity: 0.3,
  },
  arrowGlyph: {
    fontFamily: DFonts.semi,
    fontSize: 26,
    lineHeight: 28,
    marginTop: -3,
    color: D.ink,
  },
  phoneArrows: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    paddingTop: 12,
  },
  thumbs: {
    flexGrow: 0,
    marginTop: 16,
  },
  thumbsContent: {
    gap: 8,
    paddingHorizontal: 16,
    marginHorizontal: 'auto',
  },
  thumb: {
    width: 88,
    height: 66,
    borderRadius: 6,
    overflow: 'hidden',
    opacity: 0.55,
    borderWidth: 2,
    borderColor: 'transparent',
    backgroundColor: '#2a2a2a',
  },
  thumbCurrent: {
    opacity: 1,
    borderColor: '#fff',
  },
});
