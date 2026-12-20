import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { InviteComposer, type ComposeTarget } from '@/components/admin/invite-composer';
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
  isSendProblem,
  SEND_LABELS,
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
  const [composing, setComposing] = useState<ComposeTarget | null>(null);

  const compose = (row: InvitationRow) => {
    setComposing({
      kind: 'resend',
      invite: row,
      venue: venues.venues.find((v) => v.id === row.venueId) ?? null,
    });
  };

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
    {
      key: 'emailed',
      title: 'Last email',
      flex: 1.3,
      render: (row) =>
        row.lastSend ? (
          <View>
            <Text variant="body">{formatDate(row.lastSend.at, true)}</Text>
            <Text variant="caption" color={isSendProblem(row.lastSend.status) ? Colors.eyebrow : undefined}>
              {SEND_LABELS[row.lastSend.status]}
              {row.sendCount > 1 ? ` · ${row.sendCount} emails` : ''}
            </Text>
          </View>
        ) : (
          '—'
        ),
    },
    {
      key: 'actions',
      title: '',
      flex: 2.4,
      render: (row) => <RowActions row={row} reload={reload} onEmail={() => compose(row)} />,
    },
  ];

  return (
    <Page title="Invitations" subtitle="Venue-specific links for owners to claim their listing.">
      <Section title={composing?.kind === 'resend' ? 'Invitation email' : 'New invitation'}>
        <LoadState loaded={venues}>
          {() =>
            composing ? (
              <InviteComposer
                key={composing.kind === 'new' ? composing.venue.id : composing.invite.id}
                target={composing}
                onClose={() => setComposing(null)}
                onSent={reload}
              />
            ) : (
              <NewInvitation
                venues={venues.venues}
                onCompose={(venue) => setComposing({ kind: 'new', venue })}
              />
            )
          }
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

function NewInvitation({
  venues,
  onCompose,
}: {
  venues: AdminVenue[];
  onCompose: (venue: AdminVenue) => void;
}) {
  const [search, setSearch] = useState('');
  const [venueId, setVenueId] = useState<string | null>(null);

  const invitable = venues.filter((v) => !v.archived && !v.claim && !v.liveInvite);
  const shown = invitable.filter((v) => matches(search, [v.name, v.neighborhood])).slice(0, 24);
  const venue = invitable.find((v) => v.id === venueId) ?? null;

  return (
    <Card>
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
      <Button
        label={venue ? `Generate Invite Email for ${venue.name}` : 'Generate Invite Email'}
        onPress={() => venue && onCompose(venue)}
        disabled={!venue}
        style={styles.self}
      />
    </Card>
  );
}

function RowActions({
  row,
  reload,
  onEmail,
}: {
  row: InvitationRow;
  reload: () => void;
  onEmail: () => void;
}) {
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
        {canChange ? (
          <Button
            variant="secondary"
            label={row.lastSend ? 'Resend email' : 'Email'}
            disabled={busy}
            onPress={onEmail}
            style={adminStyles.smallButton}
          />
        ) : null}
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
  self: { alignSelf: 'flex-start' },
  actions: { gap: Spacing.xs },
  linkBox: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: Radii.sm,
    backgroundColor: Colors.background,
  },
});
