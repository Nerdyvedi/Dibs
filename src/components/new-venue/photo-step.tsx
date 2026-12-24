import { Image } from 'expo-image';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { buttonStyles } from '@/components/discovery/buttons';
import { PhotoViewer, type GalleryPhoto } from '@/components/discovery/venue-gallery';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { MAX_PHOTOS, RECOMMENDED_PHOTOS } from '@/lib/new-venue-model';
import type { PickedFile } from '@/lib/photo-draft';
import { pickPhotoFromLibrary, pickPhotosFromLibrary } from '@/lib/photos';

import { ERROR, StepHeading } from './form';
import type { PhotoUploads, Tile } from './photo-uploads';

/**
 * Step 3: the gallery. Drop photos onto the page or browse for them, several
 * at once; each uploads straight away with its own progress. The first is
 * the cover organisers see on Explore.
 */
export function PhotoStep({
  uploads,
  venueName,
  error,
}: {
  uploads: PhotoUploads;
  venueName: string;
  error?: string;
}) {
  const { isPhone } = useDiscoveryLayout();
  const [problem, setProblem] = useState<string | null>(null);
  const [previewing, setPreviewing] = useState<number | null>(null);
  const { tiles } = uploads;
  const room = MAX_PHOTOS - tiles.length;
  const done = uploads.photos.length;

  async function browse() {
    setProblem(null);
    try {
      const picked = await pickPhotosFromLibrary(Math.max(1, room));
      if (picked.length > 0) setProblem(uploads.add(picked));
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Couldn’t open your photos.');
    }
  }

  async function replace(index: number) {
    setProblem(null);
    try {
      const picked = await pickPhotoFromLibrary();
      if (picked) setProblem(uploads.replace(index, picked));
    } catch (err) {
      setProblem(err instanceof Error ? err.message : 'Couldn’t open your photos.');
    }
  }

  const gallery: GalleryPhoto[] = tiles.map((tile, index) => ({
    key: tile.key,
    source: tile.image?.kind === 'upload' ? { uri: tile.image.url } : tile.uri ? { uri: tile.uri } : undefined,
    label: `${venueName || 'Your venue'}, photo ${index + 1} of ${tiles.length}`,
  }));

  return (
    <View>
      <StepHeading
        title="Show off your space"
        lead="Help organisers picture their next event at your venue."
      />

      <DropZone
        onFiles={(files) => setProblem(uploads.add(files))}
        onBrowse={() => void browse()}
        disabled={room <= 0}
        compact={tiles.length > 0}
      />

      <Text style={styles.counter}>
        {tiles.length === 0
          ? `At least one photo is required. We recommend ${RECOMMENDED_PHOTOS} or more — up to ${MAX_PHOTOS}.`
          : `${tiles.length} of ${MAX_PHOTOS} photos. ${
              done < RECOMMENDED_PHOTOS
                ? `Venues with ${RECOMMENDED_PHOTOS} or more photos get more enquiries.`
                : 'Looking good.'
            }`}
      </Text>
      {uploads.uploading > 0 ? (
        <Text style={styles.status} aria-live="polite">
          Uploading {uploads.uploading === 1 ? '1 photo' : `${uploads.uploading} photos`}… You can
          keep going while they finish.
        </Text>
      ) : null}
      {problem || error ? (
        <Text role="alert" style={styles.problem}>
          {problem ?? error}
        </Text>
      ) : null}

      {tiles.length > 0 ? (
        <View role="list" aria-label="Your photos" style={styles.grid}>
          {tiles.map((tile, index) => (
            <PhotoTile
              key={tile.key}
              tile={tile}
              index={index}
              count={tiles.length}
              source={gallery[index].source}
              alt={gallery[index].label}
              wide={isPhone}
              onPreview={() => setPreviewing(index)}
              onCover={() => uploads.cover(index)}
              onMove={(by) => uploads.move(index, by)}
              onReplace={() => void replace(index)}
              onRemove={() => uploads.remove(index)}
              onRetry={() => uploads.retry(tile.key)}
            />
          ))}
        </View>
      ) : null}

      <PhotoViewer photos={gallery} index={previewing} onChange={setPreviewing} />
    </View>
  );
}

/**
 * Where photos go in. On the web it is also a drop target for files dragged
 * from the desktop; everywhere, pressing it opens the photo picker.
 */
function DropZone({
  onFiles,
  onBrowse,
  disabled,
  compact,
}: {
  onFiles: (files: PickedFile[]) => void;
  onBrowse: () => void;
  disabled: boolean;
  compact: boolean;
}) {
  const ref = useRef<View>(null);
  const [over, setOver] = useState(false);
  const [hovered, setHovered] = useState(false);
  const web = Platform.OS === 'web';

  useEffect(() => {
    if (!web || disabled) return;
    // react-native-web renders a View as a div; its ref is that element.
    const node = ref.current as unknown as HTMLElement | null;
    if (!node?.addEventListener) return;
    const onOver = (event: DragEvent) => {
      event.preventDefault();
      setOver(true);
    };
    const onLeave = () => setOver(false);
    const onDrop = (event: DragEvent) => {
      event.preventDefault();
      setOver(false);
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (files.length === 0) return;
      onFiles(
        files.map((file) => ({
          uri: URL.createObjectURL(file),
          mimeType: file.type || null,
          fileSize: file.size,
          fileName: file.name,
        })),
      );
    };
    node.addEventListener('dragover', onOver);
    node.addEventListener('dragleave', onLeave);
    node.addEventListener('drop', onDrop);
    return () => {
      node.removeEventListener('dragover', onOver);
      node.removeEventListener('dragleave', onLeave);
      node.removeEventListener('drop', onDrop);
    };
  }, [web, disabled, onFiles]);

  return (
    <Pressable
      ref={ref}
      accessibilityRole="button"
      accessibilityLabel={web ? 'Drag photos here, or browse your files' : 'Add photos'}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onBrowse}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[
        styles.drop,
        compact && styles.dropCompact,
        (hovered || over) && !disabled && styles.dropActive,
        over && styles.dropOver,
        disabled && styles.disabled,
      ]}>
      <Text style={styles.dropGlyph}>📷</Text>
      <Text style={styles.dropTitle}>
        {disabled
          ? `You’ve added ${MAX_PHOTOS} photos — the most a venue can have`
          : web
            ? over
              ? 'Drop to upload'
              : 'Drag photos here'
            : 'Add photos'}
      </Text>
      {!disabled ? (
        <>
          {web ? <Text style={styles.dropOr}>or</Text> : null}
          {/* Looks like a button; the whole zone is the one button, since a
              button inside a button is invalid on the web. */}
          <View
            pointerEvents="none"
            style={[buttonStyles.base, compact ? buttonStyles.secondary : buttonStyles.primary]}>
            <Text style={[buttonStyles.label, !compact && buttonStyles.labelPrimary]}>
              {web ? 'Browse files' : 'Choose from library'}
            </Text>
          </View>
          <Text style={styles.dropHint}>
            JPG, PNG or WebP. Choose several at once — large photos are resized for you.
          </Text>
        </>
      ) : null}
    </Pressable>
  );
}

function PhotoTile({
  tile,
  index,
  count,
  source,
  alt,
  wide,
  onPreview,
  onCover,
  onMove,
  onReplace,
  onRemove,
  onRetry,
}: {
  tile: Tile;
  index: number;
  count: number;
  source: GalleryPhoto['source'];
  alt: string;
  wide: boolean;
  onPreview: () => void;
  onCover: () => void;
  onMove: (by: -1 | 1) => void;
  onReplace: () => void;
  onRemove: () => void;
  onRetry: () => void;
}) {
  const name = index === 0 ? 'cover photo' : `photo ${index + 1}`;
  return (
    <View role="listitem" aria-label={index === 0 ? 'Cover photo' : `Photo ${index + 1}`} style={[styles.tile, wide && styles.tileWide]}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Preview ${name}`}
        onPress={onPreview}
        style={styles.frame}>
        {source ? (
          <Image source={source} alt={alt} contentFit="cover" transition={120} style={StyleSheet.absoluteFill} />
        ) : null}
        {tile.status !== 'done' ? <View style={styles.veil} pointerEvents="none" /> : null}
        <View style={styles.badges} pointerEvents="none">
          {index === 0 ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>Cover</Text>
            </View>
          ) : null}
        </View>
        {tile.status === 'uploading' ? (
          <View style={styles.progressBox} pointerEvents="none">
            <Text style={styles.progressText}>Uploading {Math.round(tile.progress * 100)}%</Text>
            <View
              style={styles.track}
              role="progressbar"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={Math.round(tile.progress * 100)}>
              <View style={[styles.fill, { width: `${Math.max(4, tile.progress * 100)}%` }]} />
            </View>
          </View>
        ) : null}
      </Pressable>

      {tile.status === 'failed' ? (
        <View style={styles.failed}>
          <Text role="alert" style={styles.failedText}>
            {tile.error ?? 'The upload didn’t finish.'}
          </Text>
          <View style={styles.actions}>
            <Action label="Retry" onPress={onRetry} />
            <Action label="Remove" danger onPress={onRemove} />
          </View>
        </View>
      ) : (
        <View style={styles.actions}>
          {index > 0 ? (
            <Action
              label="Make cover"
              accessibilityLabel={`Make ${name} the cover`}
              onPress={onCover}
            />
          ) : null}
          <Action
            label="←"
            accessibilityLabel={`Move ${name} earlier`}
            disabled={index === 0}
            onPress={() => onMove(-1)}
          />
          <Action
            label="→"
            accessibilityLabel={`Move ${name} later`}
            disabled={index === count - 1}
            onPress={() => onMove(1)}
          />
          <Action
            label="Replace"
            accessibilityLabel={`Replace ${name}`}
            disabled={tile.status === 'uploading'}
            onPress={onReplace}
          />
          <Action
            label="Remove"
            accessibilityLabel={`Remove ${name}`}
            danger
            onPress={onRemove}
          />
        </View>
      )}
    </View>
  );
}

function Action({
  label,
  accessibilityLabel,
  onPress,
  disabled,
  danger,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[styles.action, hovered && !disabled && styles.actionHover, disabled && styles.disabled]}>
      <Text style={[styles.actionText, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  drop: {
    marginTop: 24,
    paddingVertical: 34,
    paddingHorizontal: 20,
    alignItems: 'center',
    gap: 8,
    borderRadius: 14,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: '#cfcdc9',
    backgroundColor: D.hero,
  },
  dropCompact: {
    paddingVertical: 20,
  },
  dropActive: {
    borderColor: D.ink,
  },
  dropOver: {
    backgroundColor: D.favBadgeBg,
    borderColor: D.coral,
  },
  dropGlyph: {
    fontSize: 28,
  },
  dropTitle: {
    fontFamily: DFonts.semi,
    fontSize: 17,
    lineHeight: 23,
    color: D.ink,
    textAlign: 'center',
  },
  dropOr: {
    fontFamily: DFonts.regular,
    fontSize: 13,
    color: D.muted,
  },
  dropHint: {
    marginTop: 4,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
    textAlign: 'center',
  },
  counter: {
    marginTop: 14,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  status: {
    marginTop: 6,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  problem: {
    marginTop: 8,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: ERROR,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 16,
  },
  tile: {
    width: 220,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.line,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  tileWide: {
    width: '100%',
  },
  frame: {
    width: '100%',
    aspectRatio: 4 / 3,
    backgroundColor: D.soft,
    overflow: 'hidden',
  },
  veil: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(255,255,255,0.45)',
  },
  badges: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    gap: 6,
  },
  badge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: D.ink,
  },
  badgeText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    color: '#fff',
  },
  progressBox: {
    position: 'absolute',
    left: 10,
    right: 10,
    bottom: 10,
    padding: 8,
    gap: 6,
    borderRadius: 8,
    backgroundColor: 'rgba(255,255,255,0.94)',
  },
  progressText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    color: D.ink,
  },
  track: {
    height: 4,
    borderRadius: 2,
    backgroundColor: D.line,
    overflow: 'hidden',
  },
  fill: {
    height: 4,
    backgroundColor: D.coral,
  },
  failed: {
    paddingHorizontal: 10,
    paddingTop: 8,
  },
  failedText: {
    fontFamily: DFonts.medium,
    fontSize: 12,
    lineHeight: 17,
    color: ERROR,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 10,
  },
  action: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
  },
  actionHover: {
    backgroundColor: D.soft,
  },
  actionText: {
    fontFamily: DFonts.semi,
    fontSize: 13,
    color: D.ink,
  },
  danger: {
    color: ERROR,
  },
  disabled: {
    opacity: 0.45,
  },
});
