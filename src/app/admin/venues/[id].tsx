import { Image } from 'expo-image';
import { Link, router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  adminStyles,
  Button,
  Card,
  CopyButton,
  FormField,
  LinkText,
  LoadState,
  Notice,
  Page,
  Section,
  Status,
} from '@/components/admin/ui';
import { EnquiryTable, EventTable } from '@/components/admin/tables';
import { useAdminVenues, type AdminVenue } from '@/components/admin/use-admin-venues';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { venuePhoto } from '@/data/venues';
import {
  admin,
  AdminFailure,
  fieldsFromVenue,
  formatDate,
  publicVenueUrl,
  seedFor,
  uploadVenuePhoto,
  type VenuesResponse,
} from '@/lib/admin';
import {
  draftErrors,
  listToText,
  makeCover,
  MAX_PHOTOS,
  movePhoto,
  removePhoto,
  textToList,
  type ListingDraft,
} from '@/lib/listing-model';
import { pickPhotoFromLibrary } from '@/lib/photos';
import type { VenueRecordFields } from '@/lib/venue-records';
import type { VenueImage } from '@/lib/venues';

export default function VenueScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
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
        return <VenueDetail key={venue.id} venue={venue} data={data} reload={loaded.reload} />;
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
  return (
    <Page
      title="Add a venue"
      subtitle="It appears on the public site as soon as it is saved, unclaimed. Add photos after the first save."
      back={{ href: '/admin/venues', label: 'Venues' }}>
      <VenueForm
        initial={EMPTY}
        onSaved={(venueId) => router.replace(`/admin/venues/${venueId}` as Href)}
      />
    </Page>
  );
}

function VenueDetail({
  venue,
  data,
  reload,
}: {
  venue: AdminVenue;
  data: VenuesResponse;
  reload: () => void;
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
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);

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

  async function generate() {
    setError(null);
    const expiresInDays = Number(days);
    if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > 90) {
      return setError('Expiry must be a whole number of days, 1–90.');
    }
    setBusy(true);
    try {
      const result = await admin.createInvitation({
        venueId: venue.id,
        email: email.trim(),
        seed: seedFor(venue),
        expiresInDays,
      });
      setLink(result.link);
      setEmail('');
      reload();
    } catch (createError) {
      setError(createError instanceof Error ? createError.message : 'Couldn’t create the invitation.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <View style={adminStyles.row}>
        <Status label="Unclaimed" />
        {venue.liveInvite ? <Status label="Invitation active" tone="live" /> : null}
      </View>
      {link ? (
        <View style={styles.linkBox}>
          <Text variant="caption">
            Send this link to the owner. It works only for the address it was made for, and stops
            working once they claim the venue.
          </Text>
          <Text variant="body" selectable style={adminStyles.mono}>
            {link}
          </Text>
          <CopyButton text={link} />
        </View>
      ) : null}
      {venue.liveInvite && !link ? (
        <Text variant="body">
          Invited {venue.liveInvite.email} on {formatDate(venue.liveInvite.createdAt)}; expires{' '}
          {formatDate(venue.liveInvite.expiresAt)}.{' '}
          <LinkText href={`/admin/invitations?q=${encodeURIComponent(venue.name)}`}>
            Copy, revoke or regenerate it
          </LinkText>
        </Text>
      ) : null}
      {!venue.liveInvite ? (
        <>
          <Text variant="bodyStrong">Invite the owner to claim it</Text>
          <View style={adminStyles.row}>
            <FormField
              label="Owner’s email"
              value={email}
              onChange={setEmail}
              placeholder="owner@venue.com"
              inputMode="email"
            />
            <View style={styles.days}>
              <FormField label="Expires after (days)" value={days} onChange={setDays} inputMode="numeric" />
            </View>
          </View>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <Button
            label={busy ? 'Generating…' : 'Generate invitation link'}
            onPress={() => void generate()}
            disabled={busy || venue.archived === true}
            style={styles.self}
          />
          {venue.archived ? (
            <Text variant="caption">Restore the venue before inviting its owner.</Text>
          ) : null}
        </>
      ) : null}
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
}: {
  venueId?: string;
  initial: VenueRecordFields;
  onSaved: (venueId: string) => void;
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
      onSaved(result.venueId);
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
  const reference = venuePhoto(venue.id);
  const initial: VenueImage[] =
    venue.gallery ?? (reference ? [{ kind: 'reference' }] : []);
  const [photos, setPhotos] = useState<VenueImage[]>(initial);
  const [saved, setSaved] = useState<VenueImage[]>(initial);
  const [busy, setBusy] = useState<'upload' | 'save' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const dirty = JSON.stringify(photos) !== JSON.stringify(saved);

  async function add() {
    setError(null);
    const picked = await pickPhotoFromLibrary();
    if (!picked) return;
    setBusy('upload');
    try {
      const photo = await uploadVenuePhoto(venue.id, picked.uri);
      setPhotos((current) => [...current, photo]);
    } catch (uploadError) {
      setError(uploadError instanceof Error ? uploadError.message : 'The upload didn’t finish.');
    } finally {
      setBusy(null);
    }
  }

  async function save() {
    setError(null);
    setBusy('save');
    try {
      await admin.saveVenue({ venueId: venue.id, fields: fieldsFromVenue(venue), photos });
      setSaved(photos);
      reload();
    } catch (saveError) {
      setError(saveError instanceof Error ? saveError.message : 'Couldn’t save the photos.');
    } finally {
      setBusy(null);
    }
  }

  return (
    <Card>
      {photos.length === 0 ? (
        <Text variant="body" color={Colors.inkMuted}>
          No photos. The listing shows a placeholder.
        </Text>
      ) : (
        <View style={styles.gallery}>
          {photos.map((photo, index) => (
            <View key={photo.kind === 'reference' ? 'reference' : photo.path} style={styles.photo}>
              <Image
                source={photo.kind === 'reference' ? reference : { uri: photo.url }}
                style={styles.photoImage}
                contentFit="cover"
                accessibilityLabel={index === 0 ? 'Cover photo' : `Photo ${index + 1}`}
              />
              <Text variant="caption">
                {index === 0 ? 'Cover' : `#${index + 1}`}
                {photo.kind === 'reference' ? ' · research photo' : ''}
              </Text>
              <View style={adminStyles.row}>
                {index > 0 ? (
                  <Small label="Make cover" onPress={() => setPhotos((p) => makeCover(p, index))} />
                ) : null}
                {index > 0 ? <Small label="←" onPress={() => setPhotos((p) => movePhoto(p, index, -1))} /> : null}
                {index < photos.length - 1 ? (
                  <Small label="→" onPress={() => setPhotos((p) => movePhoto(p, index, 1))} />
                ) : null}
                <Small label="Remove" onPress={() => setPhotos((p) => removePhoto(p, index))} />
              </View>
            </View>
          ))}
        </View>
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
      <View style={adminStyles.row}>
        <Button
          variant="secondary"
          label={busy === 'upload' ? 'Uploading…' : 'Add photo'}
          onPress={() => void add()}
          disabled={busy !== null || photos.length >= MAX_PHOTOS}
        />
        <Button
          label={busy === 'save' ? 'Saving…' : 'Save photos'}
          onPress={() => void save()}
          disabled={busy !== null || !dirty}
        />
      </View>
      <Text variant="caption">
        Up to {MAX_PHOTOS}. New photos are uploaded straight away but appear on the listing only
        once saved.
      </Text>
    </Card>
  );
}

function Small({ label, onPress }: { label: string; onPress: () => void }) {
  return <Button variant="secondary" label={label} onPress={onPress} style={styles.tiny} />;
}

const styles = StyleSheet.create({
  self: { alignSelf: 'flex-start' },
  days: { width: 200 },
  linkBox: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.background,
  },
  formGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  half: { flexGrow: 1, flexBasis: 320 },
  full: { flexBasis: '100%' },
  gallery: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  photo: { width: 200, gap: Spacing.xs },
  photoImage: {
    width: 200,
    height: 130,
    borderRadius: Radii.sm,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surfaceSunken,
  },
  tiny: { minHeight: 30, paddingVertical: 4, paddingHorizontal: 10 },
});
