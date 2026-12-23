import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DButton } from '@/components/discovery/buttons';
import { ListingPreview, openListingInNewTab } from '@/components/discovery/listing-preview';
import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import { PhotoGalleryEditor } from '@/components/photo-gallery-editor';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useListing } from '@/hooks/use-listings';
import {
  changesFrom,
  draftErrors,
  draftFromListing,
  LIST_LIMITS,
  TEXT_LIMITS,
  type ListField,
  type Listing,
  type ListingDraft,
  type TextField,
} from '@/lib/listing-model';
import { uploadListingPhoto } from '@/lib/listings';
import { OnboardingFailure, updateListing } from '@/lib/onboarding';
import {
  commitDraft,
  draftChanged,
  draftFromImages,
  pendingCount,
  uploadFailureMessage,
  type DraftPhoto,
} from '@/lib/photo-draft';
import { useAuth } from '@/state/auth';
import { useNotify } from '@/state/discovery';

/**
 * Hosting › Edit listing (/hosting/edit?venue=…). Everything organisers see
 * about the space, editable by its owner.
 *
 * Every change is saved through the updateListing function, which checks on
 * the server that the signed-in account owns this listing; this screen's own
 * check only decides what to show. Photos and details each have their own
 * Save, so a slow upload never holds up a typo fix.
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
  const router = useRouter();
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

  function leave() {
    if (router.canGoBack()) router.back();
    else router.replace('/hosting/listings');
  }

  async function save() {
    setSaveError(null);
    // Nothing to write: Save just takes you back.
    if (!dirty) {
      leave();
      return;
    }
    const found = draftErrors(draft);
    if (Object.keys(found).length > 0) {
      setErrors(found as Record<string, string>);
      setSaveError('Some details need another look.');
      return;
    }
    setSaving(true);
    try {
      await updateListing(listing.venueId, changes);
      setErrors({});
      notify('Listing updated');
      leave();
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
        <DButton
          variant="secondary"
          label="View listing"
          onPress={() => {
            if (!openListingInNewTab(listing.venueId)) setPreviewing(true);
          }}
        />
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
            disabled={saving}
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
 * The gallery: add several photos at once, preview, choose the cover,
 * reorder, replace and delete. Changes are a draft until Save photos, which
 * uploads any new files and then saves the order through updateListing. The
 * function checks ownership and that every photo was uploaded for this
 * listing, and deletes the owner's files that were dropped.
 */
function PhotoManager({ listing, uid }: { listing: Listing; uid: string }) {
  const notify = useNotify();
  const saved = listing.photos;
  const [draft, setDraft] = useState<DraftPhoto[]>(() => draftFromImages(saved));
  const [basis, setBasis] = useState(saved);
  const [busy, setBusy] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const dirty = draftChanged(draft, saved);

  // The listing changed elsewhere (another tab, the team) while nothing was
  // being edited here: show what is saved now.
  if (basis !== saved) {
    setBasis(saved);
    if (!draftChanged(draft, basis)) setDraft(draftFromImages(saved));
  }

  async function save() {
    setProblem(null);
    const waiting = pendingCount(draft);
    setBusy(waiting > 0 ? `Uploading ${waiting === 1 ? '1 photo' : `${waiting} photos`}…` : 'Saving…');
    try {
      const result = await commitDraft(draft, (uri) =>
        uploadListingPhoto(uid, listing.venueId, uri),
      );
      setDraft(result.draft);
      if (!result.images) {
        setProblem(uploadFailureMessage(result.failed, result.lastError));
        return;
      }
      setBusy('Saving…');
      await updateListing(listing.venueId, { photos: result.images });
      notify('Photos saved');
    } catch (error) {
      setProblem(error instanceof Error ? error.message : 'Couldn’t save your photos. Try again.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.sectionTitle}>
        Photos
      </Text>
      <View style={styles.photoEditor}>
        <PhotoGalleryEditor
          venueId={listing.venueId}
          venueName={listing.name}
          value={draft}
          onChange={(next) => {
            setDraft(next);
            setProblem(null);
          }}
          onProblem={setProblem}
          disabled={busy !== null}
        />
      </View>
      {problem ? (
        <Text role="alert" style={styles.error}>
          {problem}
        </Text>
      ) : null}
      {dirty || busy ? (
        <View style={[styles.saveRow, styles.photoSaveRow]}>
          <DButton
            label={busy ?? 'Save photos'}
            onPress={() => void save()}
            disabled={busy !== null}
          />
          {!busy ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDraft(draftFromImages(saved));
                setProblem(null);
              }}
              hitSlop={6}>
              <Text style={styles.textButton}>Discard photo changes</Text>
            </Pressable>
          ) : null}
        </View>
      ) : null}
    </View>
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
  photoEditor: {
    marginTop: 10,
  },
  photoSaveRow: {
    marginTop: 16,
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
});
