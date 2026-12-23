import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { ListingPreview } from '@/components/discovery/listing-preview';
import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { VenuePhoto } from '@/components/discovery/venue-photo';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useListing } from '@/hooks/use-listings';
import {
  changesFrom,
  draftErrors,
  draftFromListing,
  LIST_LIMITS,
  makeCover,
  MAX_PHOTOS,
  movePhoto,
  photoSlots,
  removePhoto,
  replacePhoto,
  TEXT_LIMITS,
  type ListField,
  type Listing,
  type ListingDraft,
  type TextField,
} from '@/lib/listing-model';
import { uploadListingPhoto } from '@/lib/listings';
import { OnboardingFailure, updateListing } from '@/lib/onboarding';
import { pickPhotoFromLibrary, pickPhotosFromLibrary } from '@/lib/photos';
import type { VenueImage } from '@/lib/venues';
import { useAuth } from '@/state/auth';
import { useNotify } from '@/state/discovery';

/**
 * Hosting › Edit listing (/hosting/edit?venue=…). Everything organisers see
 * about the space, editable by its owner.
 *
 * Every change is saved through the updateListing function, which checks on
 * the server that the signed-in account owns this listing; this screen's own
 * check only decides what to show. Photos save as soon as they change, so an
 * upload is never left stranded by forgetting to press Save; the details
 * save together.
 */
export default function EditListingScreen() {
  const params = useLocalSearchParams<{ venue?: string }>();
  const venueId = typeof params.venue === 'string' ? params.venue : undefined;
  const router = useRouter();
  const { user } = useAuth();
  const { data: listing, loading, error } = useListing(venueId);

  let body: React.ReactNode;
  if (loading) {
    body = (
      <View style={styles.loading}>
        <ActivityIndicator color={D.ink} accessibilityLabel="Loading your listing" />
      </View>
    );
  } else if (error) {
    body = <EmptyState title="Couldn’t load this listing" body={error} />;
  } else if (!listing) {
    body = (
      <EmptyState
        title="That listing doesn’t exist"
        body="It may have been removed, or the link is incomplete."
        action="Go to My Listings"
        onAction={() => router.replace('/hosting/listings')}
      />
    );
  } else if (listing.ownerId !== user?.uid) {
    body = (
      <EmptyState
        title="You can only edit spaces you own"
        body="This listing belongs to another account. If it’s yours, sign in with the email address you claimed it with."
        action="Go to My Listings"
        onAction={() => router.replace('/hosting/listings')}
      />
    );
  } else {
    body = <Editor listing={listing} uid={user.uid} />;
  }

  return (
    <>
      <Head>
        <title>{listing ? `Edit ${listing.name}` : 'Edit listing'} — Dibs</title>
      </Head>
      <DiscoveryPage>{body}</DiscoveryPage>
    </>
  );
}

type FieldSpec = {
  field: TextField | ListField;
  label: string;
  hint?: string;
  multiline?: boolean;
  inputMode?: 'email' | 'tel' | 'url' | 'text';
};

const SECTIONS: { title: string; fields: FieldSpec[] }[] = [
  {
    title: 'About the space',
    fields: [
      { field: 'name', label: 'Space name' },
      {
        field: 'displayType',
        label: 'Type of space',
        hint: 'For example: Private dining room, Gallery, Rooftop bar',
      },
      {
        field: 'purposeSummary',
        label: 'One-line summary',
        hint: 'Shown at the top of your listing.',
        multiline: true,
      },
      { field: 'description', label: 'Description', multiline: true },
    ],
  },
  {
    title: 'Capacity and amenities',
    fields: [
      { field: 'capacity', label: 'Capacity', hint: 'For example: 40 seated, 70 standing' },
      {
        field: 'amenities',
        label: 'Amenities',
        hint: 'One per line — for example: Projector, Wi-Fi, Step-free access',
        multiline: true,
      },
      {
        field: 'eventUses',
        label: 'Events you host',
        hint: 'One per line — for example: Birthday parties, Workshops',
        multiline: true,
      },
    ],
  },
  {
    title: 'Location and contact',
    fields: [
      { field: 'neighborhood', label: 'Neighbourhood' },
      { field: 'address', label: 'Address', multiline: true },
      { field: 'phone', label: 'Phone', inputMode: 'tel' },
      { field: 'email', label: 'Email for enquiries', inputMode: 'email' },
      { field: 'website', label: 'Website', inputMode: 'url' },
    ],
  },
];

function limitOf(field: TextField | ListField): string | null {
  if (field in TEXT_LIMITS) return `Up to ${TEXT_LIMITS[field as TextField]} characters.`;
  if (field in LIST_LIMITS) return `Up to ${LIST_LIMITS[field as ListField].maxItems}.`;
  return null;
}

function Editor({ listing, uid }: { listing: Listing; uid: string }) {
  const notify = useNotify();
  const { isPhone } = useDiscoveryLayout();
  const [previewing, setPreviewing] = useState(false);
  const [draft, setDraft] = useState<ListingDraft>(() => draftFromListing(listing));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);

  const changes = changesFrom(listing, draft);
  const dirty = Object.keys(changes).length > 0;

  function set(field: keyof ListingDraft, value: string) {
    setDraft((current) => ({ ...current, [field]: value }));
    if (errors[field]) setErrors(({ [field]: _gone, ...rest }) => rest);
  }

  async function save() {
    setSaveError(null);
    const found = draftErrors(draft);
    if (Object.keys(found).length > 0) {
      setErrors(found as Record<string, string>);
      setSaveError('Some details need another look.');
      return;
    }
    if (!dirty) {
      notify('No changes to save');
      return;
    }
    setSaving(true);
    try {
      await updateListing(listing.venueId, changes);
      setErrors({});
      notify('Listing updated');
    } catch (error) {
      if (error instanceof OnboardingFailure && error.fieldErrors) setErrors(error.fieldErrors);
      setSaveError(error instanceof Error ? error.message : 'Couldn’t save. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <View style={styles.editor}>
      <View style={[styles.top, isPhone && styles.topPhone]}>
        <View style={styles.topText}>
          <Text role="heading" aria-level={1} style={[styles.title, isPhone && styles.titlePhone]}>
            Edit your listing
          </Text>
          <Text style={styles.subtitle}>
            Changes appear on your listing for event organisers as soon as you save.
          </Text>
        </View>
        <DButton variant="secondary" label="View listing" onPress={() => setPreviewing(true)} />
      </View>

      {/* Opens over the editor, so unsaved changes stay put and you stay in hosting. */}
      {previewing ? (
        <ListingPreview venueId={listing.venueId} onClose={() => setPreviewing(false)} />
      ) : null}

      <PhotoManager listing={listing} uid={uid} />

      {SECTIONS.map((section) => (
        <View key={section.title} style={styles.section}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            {section.title}
          </Text>
          {section.fields.map((spec) => (
            <Field
              key={spec.field}
              spec={spec}
              value={draft[spec.field]}
              error={errors[spec.field]}
              onChange={(value) => set(spec.field, value)}
            />
          ))}
        </View>
      ))}

      <View style={styles.saveBar}>
        {saveError ? (
          <Text role="alert" style={styles.error}>
            {saveError}
          </Text>
        ) : null}
        <View style={styles.saveRow}>
          <DButton
            label={saving ? 'Saving…' : 'Save changes'}
            onPress={save}
            disabled={saving || !dirty}
            style={styles.saveButton}
          />
          {dirty && !saving ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraft(draftFromListing(listing));
                setErrors({});
                setSaveError(null);
              }}
              hitSlop={6}>
              <Text style={styles.textButton}>Discard changes</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </View>
  );
}

function Field({
  spec,
  value,
  error,
  onChange,
}: {
  spec: FieldSpec;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}) {
  const id = `listing-${spec.field}`;
  const hint = [spec.hint, limitOf(spec.field)].filter(Boolean).join(' ');
  return (
    <View style={styles.field}>
      <Text nativeID={`${id}-label`} style={styles.label}>
        {spec.label}
      </Text>
      <TextInput
        value={value}
        onChangeText={onChange}
        aria-labelledby={`${id}-label`}
        accessibilityLabel={spec.label}
        accessibilityHint={hint}
        aria-invalid={Boolean(error)}
        multiline={spec.multiline}
        inputMode={spec.inputMode}
        autoCapitalize={spec.inputMode && spec.inputMode !== 'text' ? 'none' : 'sentences'}
        autoCorrect={!spec.inputMode || spec.inputMode === 'text'}
        style={[
          styles.input,
          spec.multiline && styles.inputMultiline,
          spec.field === 'description' && styles.inputTall,
          error ? styles.inputError : null,
        ]}
      />
      {error ? (
        <Text role="alert" style={styles.fieldError}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

/**
 * The gallery: upload, replace, delete, reorder and choose the cover. Each
 * change is saved straight away; the first photo is the cover.
 */
function PhotoManager({ listing, uid }: { listing: Listing; uid: string }) {
  const notify = useNotify();
  const { isPhone } = useDiscoveryLayout();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** The photo awaiting a second tap to delete, by identity, not position. */
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const photos = listing.photos;
  const venue = { id: listing.venueId, name: listing.name, gallery: photos };

  async function save(next: VenueImage[], message: string, label: string) {
    setError(null);
    setBusy(label);
    try {
      await updateListing(listing.venueId, { photos: next });
      notify(message);
    } catch (saveError) {
      setError(
        saveError instanceof Error ? saveError.message : 'Couldn’t save your photos. Try again.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function add() {
    setError(null);
    let picked;
    try {
      picked = await pickPhotosFromLibrary(photoSlots(photos));
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Couldn’t open your photos.');
      return;
    }
    if (picked.length === 0) return;
    setBusy('Uploading…');
    const uploaded: VenueImage[] = [];
    let failed = 0;
    let lastError = '';
    for (const photo of picked.slice(0, photoSlots(photos))) {
      try {
        uploaded.push(await uploadListingPhoto(uid, listing.venueId, photo.uri));
      } catch (uploadError) {
        failed += 1;
        lastError = uploadError instanceof Error ? uploadError.message : '';
      }
    }
    setBusy(null);
    if (uploaded.length > 0) {
      await save(
        [...photos, ...uploaded],
        uploaded.length === 1 ? 'Photo added' : `${uploaded.length} photos added`,
        'Saving…',
      );
    }
    if (failed > 0) {
      setError(
        `${failed === 1 ? 'One photo' : `${failed} photos`} couldn’t be uploaded. ${lastError}`.trim(),
      );
    }
  }

  async function replace(index: number) {
    setError(null);
    let picked;
    try {
      picked = await pickPhotoFromLibrary();
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Couldn’t open your photos.');
      return;
    }
    if (!picked) return;
    setBusy('Uploading…');
    try {
      const uploaded = await uploadListingPhoto(uid, listing.venueId, picked.uri);
      setBusy(null);
      await save(replacePhoto(photos, index, uploaded), 'Photo replaced', 'Saving…');
    } catch (uploadError) {
      setBusy(null);
      setError(
        uploadError instanceof Error ? uploadError.message : 'The photo couldn’t be uploaded.',
      );
    }
  }

  const disabled = busy !== null;

  return (
    <View style={styles.section}>
      <View style={styles.photoHeader}>
        <View style={styles.topText}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            Photos
          </Text>
          <Text style={styles.hint}>
            The first photo is your cover. Up to {MAX_PHOTOS} photos, each under 5 MB.
          </Text>
        </View>
        <DButton
          label={busy ?? 'Add photos'}
          onPress={add}
          disabled={disabled || photoSlots(photos) === 0}
        />
      </View>

      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : null}

      {photos.length === 0 ? (
        <View style={styles.noPhotos}>
          <Text style={styles.hint}>
            No photos yet. Listings with photos get far more interest from organisers.
          </Text>
        </View>
      ) : (
        <View role="list" aria-label="Your photos" style={styles.photoGrid}>
          {photos.map((photo, index) => {
            const label = index === 0 ? 'Cover photo' : `Photo ${index + 1}`;
            const key = photo.kind === 'upload' ? photo.path : 'reference';
            const confirming = confirmDelete === key;
            return (
              <View
                key={key}
                role="listitem"
                aria-label={label}
                style={[styles.photoTile, isPhone && styles.photoTilePhone]}>
                <VenuePhoto venue={venue} image={photo} aspectRatio={4 / 3} />
                {index === 0 ? (
                  <View style={styles.coverBadge}>
                    <Text style={styles.coverBadgeText}>Cover</Text>
                  </View>
                ) : null}
                {photo.kind === 'reference' ? (
                  <Text style={styles.photoNote}>The photo Dibs listed your space with</Text>
                ) : null}
                <View style={styles.photoActions}>
                  {index > 0 ? (
                    <PhotoAction
                      label="Make cover"
                      disabled={disabled}
                      onPress={() =>
                        save(makeCover(photos, index), 'Cover photo updated', 'Saving…')
                      }
                    />
                  ) : null}
                  <PhotoAction
                    label="←"
                    accessibilityLabel={`Move ${label.toLowerCase()} earlier`}
                    disabled={disabled || index === 0}
                    onPress={() =>
                      save(movePhoto(photos, index, -1), 'Photos reordered', 'Saving…')
                    }
                  />
                  <PhotoAction
                    label="→"
                    accessibilityLabel={`Move ${label.toLowerCase()} later`}
                    disabled={disabled || index === photos.length - 1}
                    onPress={() => save(movePhoto(photos, index, 1), 'Photos reordered', 'Saving…')}
                  />
                  <PhotoAction
                    label="Replace"
                    accessibilityLabel={`Replace ${label.toLowerCase()}`}
                    disabled={disabled}
                    onPress={() => replace(index)}
                  />
                  <PhotoAction
                    label={confirming ? 'Confirm delete' : 'Delete'}
                    accessibilityLabel={
                      confirming
                        ? `Confirm deleting ${label.toLowerCase()}`
                        : `Delete ${label.toLowerCase()}`
                    }
                    danger
                    disabled={disabled}
                    onPress={() => {
                      if (!confirming) {
                        setConfirmDelete(key);
                        return;
                      }
                      setConfirmDelete(null);
                      void save(removePhoto(photos, index), 'Photo deleted', 'Saving…');
                    }}
                  />
                </View>
              </View>
            );
          })}
        </View>
      )}
    </View>
  );
}

function PhotoAction({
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
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.photoAction,
        pressed && styles.photoActionPressed,
        disabled && styles.disabled,
      ]}>
      <Text style={[styles.photoActionText, danger && styles.danger]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: 84,
    alignItems: 'center',
  },
  editor: {
    width: '100%',
    maxWidth: 760,
  },
  top: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 16,
    marginTop: 8,
  },
  topPhone: {
    flexDirection: 'column',
  },
  topText: {
    flex: 1,
    minWidth: 0,
  },
  title: {
    fontFamily: DFonts.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.2,
    color: D.ink,
  },
  titlePhone: {
    fontSize: 26,
    lineHeight: 31,
  },
  subtitle: {
    marginTop: 6,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.muted,
  },
  section: {
    marginTop: 32,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: D.line,
  },
  sectionTitle: {
    fontFamily: DFonts.bold,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.4,
    color: D.ink,
  },
  field: {
    marginTop: 18,
  },
  label: {
    marginBottom: 6,
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  input: {
    minHeight: 46,
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: D.ink,
  },
  inputMultiline: {
    minHeight: 92,
    textAlignVertical: 'top',
  },
  inputTall: {
    minHeight: 180,
  },
  inputError: {
    borderColor: '#a8322a',
  },
  hint: {
    marginTop: 6,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
  fieldError: {
    marginTop: 6,
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: '#a8322a',
  },
  error: {
    marginTop: 12,
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: '#a8322a',
  },
  saveBar: {
    marginTop: 32,
    paddingTop: 20,
    borderTopWidth: 1,
    borderTopColor: D.line,
  },
  saveRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 18,
    marginTop: 4,
  },
  saveButton: {
    minWidth: 180,
  },
  textButton: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  photoHeader: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 14,
  },
  noPhotos: {
    marginTop: 14,
    padding: 18,
    borderRadius: 12,
    backgroundColor: D.soft,
  },
  photoGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 14,
    marginTop: 16,
  },
  photoTile: {
    width: 232,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: D.line,
    overflow: 'hidden',
    backgroundColor: '#fff',
  },
  photoTilePhone: {
    width: '100%',
  },
  coverBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
    backgroundColor: D.ink,
  },
  coverBadgeText: {
    fontFamily: DFonts.semi,
    fontSize: 12,
    color: '#fff',
  },
  photoNote: {
    paddingHorizontal: 10,
    paddingTop: 8,
    fontFamily: DFonts.regular,
    fontSize: 12,
    lineHeight: 17,
    color: D.muted,
  },
  photoActions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    padding: 10,
  },
  photoAction: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 7,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
  },
  photoActionPressed: {
    backgroundColor: D.soft,
  },
  photoActionText: {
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
