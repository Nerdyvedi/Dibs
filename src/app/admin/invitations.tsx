import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  adminStyles,
  Button,
  Card,
  CopyButton,
  Filter,
  FormField,
  LinkText,
  LoadState,
  matches,
  Notice,
  Page,
  SearchBox,
  Section,
  Status,
  Table,
  useAdminData,
  type Column,
} from '@/components/admin/ui';
import { useAdminVenues, type AdminVenue } from '@/components/admin/use-admin-venues';
import { Pill } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';
import {
  admin,
  formatDate,
  INVITATION_LABELS,
  seedFor,
  type InvitationRow,
  type InvitationStatus,
} from '@/lib/admin';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Active' },
  { value: 'expired', label: 'Expired' },
  { value: 'revoked', label: 'Revoked' },
  { value: 'redeemed', label: 'Claimed' },
] as const;

const TONES: Record<InvitationStatus, 'live' | 'done' | 'ended'> = {
  pending: 'live',
  redeemed: 'done',
  revoked: 'ended',
  expired: 'ended',
  invalid: 'ended',
};

/**
 * Invitations to claim a venue. Each is for one venue and one address; the
 * claim checks both, and marks the invitation claimed only once the owner
 * has verified that address and the venue is theirs — opening the link
 * changes nothing.
 */
export default function Invitations() {
  const params = useLocalSearchParams<{ status?: string; q?: string }>();
  const loaded = useAdminData(() => admin.invitations());
  const venues = useAdminVenues();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [status, setStatus] = useState<string>(
    STATUS_OPTIONS.some((o) => o.value === params.status) ? String(params.status) : 'all',
  );

  const reload = () => {
    loaded.reload();
    venues.reload();
  };

  const rows = useMemo(
    () =>
      (loaded.data?.invitations ?? []).filter(
        (row) =>
          (status === 'all' || row.status === status) &&
          matches(query, [row.venueName, row.venueId, row.email]),
      ),
    [loaded.data, query, status],
  );

  const columns: Column<InvitationRow>[] = [
    {
      key: 'venue',
      title: 'Venue',
      flex: 1.6,
      render: (row) => <LinkText href={`/admin/venues/${row.venueId}`}>{row.venueName}</LinkText>,
    },
    { key: 'email', title: 'Recipient', flex: 1.8, render: (row) => row.email },
    {
      key: 'status',
      title: 'Status',
      flex: 1,
      render: (row) => (
        <View>
          <Status label={INVITATION_LABELS[row.status]} tone={TONES[row.status]} />
          {row.supersededBy ? <Text variant="caption">Replaced</Text> : null}
        </View>
      ),
    },
    { key: 'created', title: 'Created', flex: 1, render: (row) => formatDate(row.createdAt) },
    {
      key: 'expires',
      title: 'Expires',
      flex: 1,
      render: (row) =>
        row.status === 'redeemed'
          ? `Claimed ${formatDate(row.redeemedAt)}`
          : row.status === 'revoked'
            ? `Revoked ${formatDate(row.revokedAt)}`
            : formatDate(row.expiresAt),
    },
    { key: 'actions', title: '', flex: 2.4, render: (row) => <RowActions row={row} reload={reload} /> },
  ];

  return (
    <Page title="Invitations" subtitle="Venue-specific links for owners to claim their listing.">
      <Section title="New invitation">
        <LoadState loaded={venues}>
          {() => <NewInvitation venues={venues.venues} reload={reload} />}
        </LoadState>
      </Section>
      <Section title="All invitations">
        <View style={styles.filters}>
          <SearchBox value={query} onChange={setQuery} placeholder="Search by venue or email…" />
          <Filter label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
        </View>
        <LoadState loaded={loaded}>
          {() => (
            <Table columns={columns} rows={rows} rowKey={(row) => row.id} empty="No invitations match." />
          )}
        </LoadState>
      </Section>
    </Page>
  );
}

function NewInvitation({ venues, reload }: { venues: AdminVenue[]; reload: () => void }) {
  const [search, setSearch] = useState('');
  const [venueId, setVenueId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<{ link: string; venue: string } | null>(null);

  const invitable = venues.filter((v) => !v.archived && !v.claim && !v.liveInvite);
  const shown = invitable.filter((v) => matches(search, [v.name, v.neighborhood])).slice(0, 24);
  const venue = invitable.find((v) => v.id === venueId) ?? null;

  async function generate() {
    setError(null);
    if (!venue) return setError('Choose a venue.');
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
      setCreated({ link: result.link, venue: venue.name });
      setVenueId(null);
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
      {created ? (
        <View style={styles.linkBox}>
          <Text variant="bodyStrong">Invitation for {created.venue}</Text>
          <Text variant="body" selectable style={adminStyles.mono}>
            {created.link}
          </Text>
          <CopyButton text={created.link} />
        </View>
      ) : null}
      <Text variant="caption">
        Unclaimed, listed venues without an active invitation ({invitable.length}).
      </Text>
      {invitable.length === 0 ? (
        <Text variant="body" color={Colors.inkMuted}>
          Every listed venue is claimed or already invited.
        </Text>
      ) : (
        <>
          <SearchBox value={search} onChange={setSearch} placeholder="Find a venue…" />
          <View style={styles.pills}>
            {shown.map((v) => (
              <Pill key={v.id} label={v.name} selected={v.id === venueId} onPress={() => setVenueId(v.id)} />
            ))}
          </View>
        </>
      )}
      <View style={adminStyles.row}>
        <FormField label="Recipient’s email" value={email} onChange={setEmail} placeholder="owner@venue.com" inputMode="email" />
        <View style={styles.days}>
          <FormField label="Expires after (days)" value={days} onChange={setDays} inputMode="numeric" />
        </View>
      </View>
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        label={busy ? 'Generating…' : venue ? `Generate link for ${venue.name}` : 'Generate invitation link'}
        onPress={() => void generate()}
        disabled={busy}
        style={styles.self}
      />
    </Card>
  );
}

function RowActions({ row, reload }: { row: InvitationRow; reload: () => void }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [regenerating, setRegenerating] = useState(false);
  const [email, setEmail] = useState(row.email);
  const [link, setLink] = useState<string | null>(null);
  const canChange = row.status !== 'redeemed' && !row.supersededBy;

  async function run(work: () => Promise<unknown>) {
    setBusy(true);
    setError(null);
    try {
      await work();
      reload();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : 'That didn’t work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.actions}>
      <View style={adminStyles.row}>
        {row.link ? <CopyButton text={row.link} /> : null}
        {canChange && row.status === 'pending' ? (
          <Button
            variant="secondary"
            label="Revoke"
            disabled={busy}
            onPress={() => void run(() => admin.revokeInvitation(row.id))}
            style={adminStyles.smallButton}
          />
        ) : null}
        {canChange ? (
          <Button
            variant="secondary"
            label="Regenerate"
            disabled={busy}
            onPress={() => setRegenerating((open) => !open)}
            style={adminStyles.smallButton}
          />
        ) : null}
      </View>
      {regenerating ? (
        <View style={adminStyles.row}>
          <FormField label="Send the new link to" value={email} onChange={setEmail} inputMode="email" />
          <Button
            label={busy ? 'Working…' : 'Replace link'}
            disabled={busy}
            onPress={() =>
              void run(async () => {
                const result = await admin.regenerateInvitation(
                  row.id,
                  email.trim() !== row.email ? email.trim() : undefined,
                );
                setLink(result.link);
                setRegenerating(false);
              })
            }
            style={adminStyles.smallButton}
          />
        </View>
      ) : null}
      {link ? (
        <View style={styles.linkBox}>
          <Text variant="caption">New link; the old one no longer works.</Text>
          <Text variant="caption" selectable style={adminStyles.mono}>
            {link}
          </Text>
          <CopyButton text={link} />
        </View>
      ) : null}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.md },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.xs },
  days: { width: 200 },
  self: { alignSelf: 'flex-start' },
  actions: { gap: Spacing.xs },
  linkBox: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.background,
  },
});
