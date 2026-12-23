import { Link, router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState, type ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  adminStyles,
  Button,
  Card,
  FormField,
  LinkText,
  LoadState,
  Notice,
  Page,
  Section,
  Status,
} from '@/components/admin/ui';
import { InviteComposer } from '@/components/admin/invite-composer';
import { EnquiryTable, EventTable } from '@/components/admin/tables';
import { PhotoGalleryEditor } from '@/components/photo-gallery-editor';
import { useAdminVenues, type AdminVenue } from '@/components/admin/use-admin-venues';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { venuePhoto } from '@/data/venues';
import {
  admin,
  AdminFailure,
  fieldsFromVenue,
  formatDate,
  publicVenueUrl,
  SEND_LABELS,
  uploadVenuePhoto,
  type VenuesResponse,
} from '@/lib/admin';
import { draftErrors, listToText, textToList, type ListingDraft } from '@/lib/listing-model';
import {
  commitDraft,
  draftChanged,
  draftFromImages,
  pendingCount,
  uploadFailureMessage,
  type DraftPhoto,
} from '@/lib/photo-draft';
import type { VenueRecordFields } from '@/lib/venue-records';
import type { VenueImage } from '@/lib/venues';

export default function VenueScreen() {
  const { id, photos } = useLocalSearchParams<{ id: string; photos?: string }>();
  const loaded = useAdminVenues();
  const creating = id === 'new';

  return (
    <LoadState loaded={loaded}>
      {(data) => {
        const venue = loaded.venues.find((v) => v.id === id) ?? null;
        if (creating) return <NewVenue />;
        if (!venue) {
          return (
            <Page title="Venue not found" back={{ href: '/admin/venues', label: 'Venues' }}>
              <Notice tone="error">There is no venue with the id “{id}”.</Notice>
            </Page>
          );
        }
        return (
          <VenueDetail
            key={venue.id}
            venue={venue}
            data={data}
            reload={loaded.reload}
            photosFailed={photos === 'failed'}
          />
        );
      }}
    </LoadState>
  );
}

const EMPTY: VenueRecordFields = {
  name: '',
  displayType: '',
  neighborhood: '',
  purposeSummary: '',
  description: '',
  address: '',
  capacity: '',
  phone: '',
  email: '',
  website: '',
  amenities: [],
  eventUses: [],
};

function NewVenue() {
  const [photos, setPhotos] = useState<DraftPhoto[]>([]);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);

  /**
   * Photos are stored under the venue's id, which the function makes when
   * the venue is created, so they upload just after it. A photo that fails
   * is left off rather than undoing the venue; its page says so.
   */
  async function afterCreate(venueId: string, fields: VenueRecordFields): Promise<boolean> {
    if (photos.length === 0) return true;
    const result = await commitDraft(photos, (uri) => uploadVenuePhoto(venueId, uri));
    const images = result.draft.flatMap((photo) => (photo.state === 'saved' ? [photo.image] : []));
    if (images.length > 0) await admin.saveVenue({ venueId, fields, photos: images });
    return result.failed === 0;
  }

  return (
    <Page
      title="Add a venue"
      subtitle="It appears on the public site as soon as it is saved, unclaimed."
      back={{ href: '/admin/venues', label: 'Venues' }}>
      <VenueForm
        initial={EMPTY}
        afterCreate={afterCreate}
        onSaved={(venueId, photosSaved) =>
          router.replace(
            `/admin/venues/${venueId}${photosSaved === false ? '?photos=failed' : ''}` as Href,
          )
        }
        extra={
          <View style={styles.newPhotos}>
            <Text variant="bodyStrong">Photos</Text>
            <PhotoGalleryEditor
              venueId=""
              venueName="New venue"
              value={photos}
              onChange={(next) => {
                setPhotos(next);
                setPhotoProblem(null);
              }}
              onProblem={setPhotoProblem}
            />
            {photoProblem ? <Notice tone="error">{photoProblem}</Notice> : null}
          </View>
        }
      />
    </Page>
  );
}

function VenueDetail({
  venue,
  data,
  reload,
  photosFailed,
}: {
  venue: AdminVenue;
  data: VenuesResponse;
  reload: () => void;
  /** Some photos picked while creating the venue didn't upload. */
  photosFailed: boolean;
}) {
  const [archiving, setArchiving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const enquiries = data.enquiries.filter((row) => row.venueId === venue.id);
  const events = data.events.filter((row) => row.venueId === venue.id);

  async function toggleArchived() {
    setArchiving(true);
    setMessage(null);
    try {
      await admin.setVenueArchived(venue.id, !venue.archived, venue.name);
      reload();
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'That didn’t work.');
      setArchiving(false);
    }
  }

  return (
    <Page
      title={venue.name}
      subtitle={`${venue.id} · ${venue.origin === 'admin' ? 'added in the admin portal' : 'research catalogue'}`}
      back={{ href: '/admin/venues', label: 'Venues' }}
      actions={
        <>
          {!venue.archived ? (
            <Link href={publicVenueUrl(venue.id) as Href} target="_blank">
              <Text variant="bodyStrong" color={Colors.eyebrow}>
                Preview public page ↗
              </Text>
            </Link>
          ) : null}
          <Button
            variant={venue.archived ? 'primary' : 'secondary'}
            label={archiving ? 'Saving…' : venue.archived ? 'Restore venue' : 'Archive venue'}
            disabled={archiving}
            onPress={() => void toggleArchived()}
            style={adminStyles.smallButton}
          />
        </>
      }>
      {venue.archived ? (
        <Notice>Archived: hidden from the public site. Restore it to list it again.</Notice>
      ) : null}
      {message ? <Notice tone="error">{message}</Notice> : null}
      {photosFailed ? (
        <Notice tone="error">
          The venue was created, but some of its photos didn’t upload. Add them again under Photos.
        </Notice>
      ) : null}

      <Section title="Ownership">
        <Ownership venue={venue} reload={reload} />
      </Section>

      <Section title="Details">
        {venue.claim ? (
          <Notice>
            Claimed: organisers see the owner’s own listing. Changes here update Dibs’ record of the
            venue, not what the owner has written.
          </Notice>
        ) : null}
        <VenueForm venueId={venue.id} initial={fieldsFromVenue(venue)} onSaved={reload} />
      </Section>

      <Section title="Photos">
        <Photos venue={venue} reload={reload} />
      </Section>

      <Section title={`Event enquiries (${enquiries.length})`}>
        <EnquiryTable rows={enquiries} />
      </Section>

      <Section title={`Events at this venue (${events.length})`}>
        <EventTable rows={events} />
      </Section>
    </Page>
  );
}

// ——— Ownership and invitations ————————————————————————————————

function Ownership({ venue, reload }: { venue: AdminVenue; reload: () => void }) {
  const [composing, setComposing] = useState(false);

  if (venue.claim) {
    return (
      <Card>
        <Status label="Claimed" tone="done" />
        <Text variant="body">
          Owned by{' '}
          <LinkText href={`/admin/organisers/${venue.claim.ownerId}`}>
            {venue.claim.ownerEmail || venue.claim.ownerId}
          </LinkText>{' '}
          since {formatDate(venue.claim.claimedAt)}.
        </Text>
      </Card>
    );
  }

  if (composing) {
    return (
      <InviteComposer
        target={
          venue.liveInvite
            ? { kind: 'resend', invite: venue.liveInvite, venue }
            : { kind: 'new', venue }
        }
        onClose={() => setComposing(false)}
        onSent={reload}
      />
    );
  }

  const last = venue.liveInvite?.lastSend ?? null;
  return (
    <Card>
      <View style={adminStyles.row}>
        <Status label="Unclaimed" />
        {venue.liveInvite ? <Status label="Invitation active" tone="live" /> : null}
      </View>
      {venue.liveInvite ? (
        <>
          <Text variant="body">
            Invited {venue.liveInvite.email} on {formatDate(venue.liveInvite.createdAt)}; expires{' '}
            {formatDate(venue.liveInvite.expiresAt)}.
            {last
              ? ` Last emailed ${formatDate(last.at, true)} to ${last.to} (${SEND_LABELS[last.status].replace(/^\w/, (c) => c.toLowerCase())}).`
              : ' Not emailed from the portal yet.'}{' '}
            <LinkText href={`/admin/invitations?q=${encodeURIComponent(venue.name)}`}>
              Copy, revoke or regenerate it
            </LinkText>
          </Text>
          <Button
            variant="secondary"
            label="Resend invite email"
            onPress={() => setComposing(true)}
            style={styles.self}
          />
        </>
      ) : (
        <>
          <Text variant="bodyStrong">Invite the owner to claim it</Text>
          <Text variant="caption">
            Write and preview a branded email with this venue’s own invitation link. The link is
            created for the address you send it to.
          </Text>
          <Button
            label="Generate Invite Email"
            onPress={() => setComposing(true)}
            disabled={venue.archived === true}
            style={styles.self}
          />
          {venue.archived ? (
            <Text variant="caption">Restore the venue before inviting its owner.</Text>
          ) : null}
        </>
      )}
    </Card>
  );
}

// ——— The details form ————————————————————————————————————————

const TEXT_FIELDS: {
  key: keyof ListingDraft;
  label: string;
  multiline?: boolean;
  inputMode?: 'email' | 'tel' | 'url';
  hint?: string;
}[] = [
  { key: 'name', label: 'Name' },
  { key: 'displayType', label: 'Type of space', hint: 'e.g. Private event room' },
  { key: 'neighborhood', label: 'Neighbourhood' },
  { key: 'capacity', label: 'Capacity', hint: 'As the venue states it, e.g. “Up to 40 standing”' },
  { key: 'purposeSummary', label: 'One-line summary', multiline: true },
  { key: 'description', label: 'Description', multiline: true },
  { key: 'address', label: 'Address' },
  { key: 'phone', label: 'Phone', inputMode: 'tel' },
  { key: 'email', label: 'Contact email', inputMode: 'email' },
  { key: 'website', label: 'Website', inputMode: 'url' },
];

function toDraft(fields: VenueRecordFields): ListingDraft {
  return {
    ...fields,
    amenities: listToText(fields.amenities),
    eventUses: listToText(fields.eventUses),
  };
}

function VenueForm({
  venueId,
  initial,
  onSaved,
  afterCreate,
  extra,
}: {
  venueId?: string;
  initial: VenueRecordFields;
  /** photosSaved is false when afterCreate reported that photos failed. */
  onSaved: (venueId: string, photosSaved?: boolean) => void;
  /** Runs once a new venue exists; resolves false if part of it failed. */
  afterCreate?: (venueId: string, fields: VenueRecordFields) => Promise<boolean>;
  /** Shown above the save button. */
  extra?: ReactNode;
}) {
  const [draft, setDraft] = useState<ListingDraft>(() => toDraft(initial));
  const [saved, setSaved] = useState<ListingDraft>(() => toDraft(initial));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [done, setDone] = useState(false);
  const errors = useMemo(() => draftErrors(draft), [draft]);
  const [tried, setTried] = useState(false);
  const dirty = JSON.stringify(draft) !== JSON.stringify(saved);

  const set = (key: keyof ListingDraft) => (value: string) => {
    setDone(false);
    setDraft((d) => ({ ...d, [key]: value }));
  };

  async function save() {
    setTried(true);
    setError(null);
    setServerErrors({});
    if (Object.keys(errors).length > 0) return setError('Some details need another look.');
    setBusy(true);
    try {
      const fields: VenueRecordFields = {
        name: draft.name.trim(),
        displayType: draft.displayType.trim(),
        neighborhood: draft.neighborhood.trim(),
        purposeSummary: draft.purposeSummary.trim(),
        description: draft.description.trim(),
        address: draft.address.trim(),
        capacity: draft.capacity.trim(),
        phone: draft.phone.trim(),
        email: draft.email.trim(),
        website: draft.website.trim(),
        amenities: textToList(draft.amenities),
        eventUses: textToList(draft.eventUses),
      };
      const result = await admin.saveVenue({ ...(venueId ? { venueId } : {}), fields });
      setSaved(draft);
      setDone(true);
      let photosSaved: boolean | undefined;
      if (result.created && afterCreate) {
        photosSaved = await afterCreate(result.venueId, fields).catch(() => false);
      }
      onSaved(result.venueId, photosSaved);
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Couldn’t save.');
      if (saveError instanceof AdminFailure && saveError.fieldErrors) setServerErrors(saveError.fieldErrors);
    } finally {
      setBusy(false);
    }
  }

  const fieldError = (key: keyof ListingDraft) =>
    serverErrors[key] ?? (tried ? errors[key as keyof typeof errors] : undefined);

  return (
    <Card>
      <View style={styles.formGrid}>
        {TEXT_FIELDS.map((field) => (
          <View key={field.key} style={field.multiline ? styles.full : styles.half}>
            <FormField
              label={field.label}
              value={draft[field.key]}
              onChange={set(field.key)}
              multiline={field.multiline}
              inputMode={field.inputMode}
              hint={field.hint}
              error={fieldError(field.key)}
            />
          </View>
        ))}
        <View style={styles.half}>
          <FormField
            label="Amenities"
            value={draft.amenities}
            onChange={set('amenities')}
            multiline
            hint="One per line, e.g. Projector, Step-free access"
            error={fieldError('amenities')}
          />
        </View>
        <View style={styles.half}>
          <FormField
            label="Tags: events it suits"
            value={draft.eventUses}
            onChange={set('eventUses')}
            multiline
            hint="One per line. Organisers search these, e.g. Birthday parties"
            error={fieldError('eventUses')}
          />
        </View>
      </View>
      {extra}
      {error ? <Notice tone="error">{error}</Notice> : null}
      {done && !dirty ? <Notice tone="success">Saved.</Notice> : null}
      <Button
        label={busy ? 'Saving…' : venueId ? 'Save changes' : 'Create venue'}
        onPress={() => void save()}
        disabled={busy || (Boolean(venueId) && !dirty)}
        style={styles.self}
      />
    </Card>
  );
}

// ——— Photos ————————————————————————————————————————————————

function Photos({ venue, reload }: { venue: AdminVenue; reload: () => void }) {
  const saved = useMemo<VenueImage[]>(
    () => venue.gallery ?? (venuePhoto(venue.id) ? [{ kind: 'reference' }] : []),
    [venue.gallery, venue.id],
  );
  const [photos, setPhotos] = useState<DraftPhoto[]>(() => draftFromImages(saved));
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const dirty = draftChanged(photos, saved);

  async function save() {
    setError(null);
    setDone(false);
    const waiting = pendingCount(photos);
    setBusy(waiting > 0 ? `Uploading ${waiting}…` : 'Saving…');
    try {
      const result = await commitDraft(photos, (uri) => uploadVenuePhoto(venue.id, uri));
      setPhotos(result.draft);
      if (!result.images) {
        setError(uploadFailureMessage(result.failed, result.lastError));
        return;
      }
      setBusy('Saving…');
      await admin.saveVenue({
        venueId: venue.id,
        fields: fieldsFromVenue(venue),
        photos: result.images,
      });
      setDone(true);
      reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Couldn’t save the photos.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      {venue.claim ? (
        <Notice>
          Claimed: organisers see the owner’s photos. These are Dibs’ own, and are what the owner
          started with.
        </Notice>
      ) : null}
      <PhotoGalleryEditor
        venueId={venue.id}
        venueName={venue.name}
        value={photos}
        onChange={(next) => {
          setPhotos(next);
          setError(null);
          setDone(false);
        }}
        onProblem={setError}
        disabled={busy !== null}
      />
      {error ? <Notice tone="error">{error}</Notice> : null}
      {done && !dirty ? <Notice tone="success">Photos saved.</Notice> : null}
      <View style={adminStyles.row}>
        <Button
          label={busy ?? 'Save photos'}
          onPress={() => void save()}
          disabled={busy !== null || !dirty}
        />
        {dirty && !busy ? (
          <Button
            variant="secondary"
            label="Discard changes"
            onPress={() => {
              setPhotos(draftFromImages(saved));
              setError(null);
            }}
          />
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  self: { alignSelf: 'flex-start' },
  formGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  half: { flexGrow: 1, flexBasis: 320 },
  full: { flexBasis: '100%' },
  newPhotos: { gap: Spacing.sm },
});
