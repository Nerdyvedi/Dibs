import { Image } from 'expo-image';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { PhotoViewer, type GalleryPhoto } from '@/components/discovery/venue-gallery';
import { imageSource } from '@/components/discovery/venue-photo';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import {
  makeCover,
  MAX_PHOTOS,
  movePhoto,
  photoSlots,
  removePhoto,
  replacePhoto,
} from '@/lib/listing-model';
import { localPhoto, pickedFileProblem, type DraftPhoto } from '@/lib/photo-draft';
import { pickPhotoFromLibrary, pickPhotosFromLibrary } from '@/lib/photos';

/**
 * Editing a venue's photos: add several at once, preview them, choose the
 * cover, reorder, replace and delete. Shared by the owner's Edit listing
 * screen and the admin portal.
 *
 * It edits a draft and nothing else. Picked files stay on this device until
 * the screen that owns the draft saves it (see commitDraft), so changes can be
 * looked over, and undone, before anyone else sees them.
 */
export function PhotoGalleryEditor({
  venueId,
  venueName,
  value,
  onChange,
  onProblem,
  disabled = false,
}: {
  venueId: string;
  venueName: string;
  value: DraftPhoto[];
  onChange: (next: DraftPhoto[]) => void;
  /** A message to show, or null to clear it. */
  onProblem: (message: string | null) => void;
  disabled?: boolean;
}) {
  const { isPhone } = useDiscoveryLayout();
  const [previewing, setPreviewing] = useState<number | null>(null);
  // Hover is tracked by hand: Pressable's style callback reports it only
  // under the react-native-web types, which CI's type check doesn't load.
  const [emptyHovered, setEmptyHovered] = useState(false);
  const slots = photoSlots(value);

  const photos: GalleryPhoto[] = value.map((photo, index) => ({
    key: photo.key,
    source: photo.state === 'local' ? { uri: photo.uri } : imageSource(venueId, photo.image),
    label: `${venueName || 'Venue'}, photo ${index + 1} of ${value.length}`,
  }));

  async function add() {
    onProblem(null);
    let picked;
    try {
      picked = await pickPhotosFromLibrary(slots);
    } catch (error) {
      onProblem(error instanceof Error ? error.message : 'Couldn’t open your photos.');
      return;
    }
    if (picked.length === 0) return;
    const problems = picked.map(pickedFileProblem).filter((p): p is string => p !== null);
    const usable = picked.filter((file) => pickedFileProblem(file) === null);
    const added = usable.slice(0, slots).map((file) => localPhoto(file.uri));
    if (added.length > 0) onChange([...value, ...added]);
    const notes = [...problems];
    if (usable.length > slots) {
      notes.push(`Only ${MAX_PHOTOS} photos fit, so ${usable.length - slots} weren’t added.`);
    }
    if (notes.length > 0) onProblem(notes.join(' '));
  }

  async function replace(index: number) {
    onProblem(null);
    let picked;
    try {
      picked = await pickPhotoFromLibrary();
    } catch (error) {
      onProblem(error instanceof Error ? error.message : 'Couldn’t open your photos.');
      return;
    }
    if (!picked) return;
    const problem = pickedFileProblem(picked);
    if (problem) {
      onProblem(problem);
      return;
    }
    onChange(replacePhoto(value, index, localPhoto(picked.uri)));
  }

  return (
    <View>
      <View style={styles.header}>
        <Text style={styles.hint}>
          {value.length === 0
            ? `Add up to ${MAX_PHOTOS} photos. Choose several at once.`
            : `${value.length} of ${MAX_PHOTOS} photos. The first is the cover organisers see when browsing.`}
        </Text>
        <DButton
          variant={value.length === 0 ? 'primary' : 'secondary'}
          label="Add photos"
          onPress={() => void add()}
          disabled={disabled || slots === 0}
        />
      </View>

      {value.length === 0 ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Add photos"
          disabled={disabled}
          onPress={() => void add()}
          onHoverIn={() => setEmptyHovered(true)}
          onHoverOut={() => setEmptyHovered(false)}
          style={[styles.empty, emptyHovered && styles.emptyHover]}>
          <Text style={styles.emptyTitle}>No photos yet</Text>
          <Text style={styles.hint}>
            Listings with photos get far more interest from organisers. JPEG, PNG, WebP or HEIC;
            large photos are resized for you.
          </Text>
        </Pressable>
      ) : (
        <View role="list" aria-label="Photos" style={styles.grid}>
          {value.map((photo, index) => {
            const label = index === 0 ? 'Cover photo' : `Photo ${index + 1}`;
            const lower = label.toLowerCase();
            return (
              <View
                key={photo.key}
                role="listitem"
                aria-label={label}
                style={[styles.tile, isPhone && styles.tilePhone]}>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`Preview ${lower}`}
                  onPress={() => setPreviewing(index)}
                  style={styles.frame}>
                  {photos[index].source ? (
                    <Image
                      source={photos[index].source}
                      alt={photos[index].label}
                      contentFit="cover"
                      transition={120}
                      style={StyleSheet.absoluteFill}
                    />
                  ) : (
                    <Text style={styles.missing}>Photo unavailable</Text>
                  )}
                  <View style={styles.badges} pointerEvents="none">
                    {index === 0 ? <Badge label="Cover" tone="ink" /> : null}
                    {photo.state === 'local' ? <Badge label="Not saved yet" tone="coral" /> : null}
                  </View>
                </Pressable>
                {photo.state === 'saved' && photo.image.kind === 'reference' ? (
                  <Text style={styles.note}>The photo Dibs first listed this space with</Text>
                ) : null}
                <View style={styles.actions}>
                  {index > 0 ? (
                    <Action
                      label="Make cover"
                      accessibilityLabel={`Make ${lower} the cover`}
                      disabled={disabled}
                      onPress={() => onChange(makeCover(value, index))}
                    />
                  ) : null}
                  <Action
                    label="←"
                    accessibilityLabel={`Move ${lower} earlier`}
                    disabled={disabled || index === 0}
                    onPress={() => onChange(movePhoto(value, index, -1))}
                  />
                  <Action
                    label="→"
                    accessibilityLabel={`Move ${lower} later`}
                    disabled={disabled || index === value.length - 1}
                    onPress={() => onChange(movePhoto(value, index, 1))}
                  />
                  <Action
                    label="Replace"
                    accessibilityLabel={`Replace ${lower}`}
                    disabled={disabled}
                    onPress={() => void replace(index)}
                  />
                  <Action
                    label="Delete"
                    accessibilityLabel={`Delete ${lower}`}
                    danger
                    disabled={disabled}
                    onPress={() => onChange(removePhoto(value, index))}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}

      <PhotoViewer photos={photos} index={previewing} onChange={setPreviewing} />
    </View>
  );
}

function Badge({ label, tone }: { label: string; tone: 'ink' | 'coral' }) {
  return (
    <View style={[styles.badge, tone === 'coral' && styles.badgeCoral]}>
      <Text style={[styles.badgeText, tone === 'coral' && styles.badgeTextCoral]}>{label}</Text>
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
      style={({ pressed }) => [
        styles.action,
        (pressed || hovered) && !disabled && styles.actionHover,
        disabled && styles.disabled,
      ]}>
      <Text style={[styles.actionText, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  hint: {
    flexShrink: 1,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
  empty: {
    marginTop: 14,
    padding: 22,
    gap: 6,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: '#d4d3d0',
    backgroundColor: D.soft,
  },
  emptyHover: {
    borderColor: D.ink,
  },
  emptyTitle: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    color: D.ink,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 16,
  },
  tile: {
    width: 232,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.line,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  tilePhone: {
    width: '100%',
  },
  frame: {
    width: '100%',
    aspectRatio: 4 / 3,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: D.soft,
    overflow: 'hidden',
  },
  missing: {
    fontFamily: DFonts.medium,
    fontSize: 13,
    color: D.muted,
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
  badgeCoral: {
    backgroundColor: D.favBadgeBg,
  },
  badgeText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    color: '#fff',
  },
  badgeTextCoral: {
    color: D.favBadgeInk,
  },
  note: {
    paddingHorizontal: 10,
    paddingTop: 8,
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: D.muted,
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
    color: '#a8322a',
  },
  disabled: {
    opacity: 0.45,
  },
});
