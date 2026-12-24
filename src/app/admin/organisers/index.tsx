import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  OrganiserInviteComposer,
  type OrganiserComposeStart,
} from '@/components/admin/organiser-invite-composer';
import {
  adminStyles,
  Button,
  Filter,
  LoadState,
  matches,
  Page,
  SearchBox,
  Section,
  Status,
  Table,
  useAdminData,
  type Column,
  type Loaded,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import {
  admin,
  formatDate,
  ROLE_LABELS,
  SEND_LABELS,
  type AccountRole,
  type AccountRow,
  type OrganiserInvitationRow,
  type SendStatus,
} from '@/lib/admin';

const ROLE_OPTIONS = [
  { value: 'organiser', label: 'Organisers' },
  { value: 'owner', label: 'Venue owners' },
  { value: 'admin', label: 'Admins' },
  { value: 'all', label: 'Everyone' },
] as const;

const SEND_TONES: Record<SendStatus, 'done' | 'warn' | 'neutral'> = {
  sent: 'done',
  logged: 'neutral',
  drafted: 'neutral',
  failed: 'warn',
};

const STATE_OPTIONS = [
  { value: 'all', label: 'Any' },
  { value: 'active', label: 'Active' },
  { value: 'suspended', label: 'Suspended' },
] as const;

/**
 * Everyone with a Dibs account. "Organisation" is searched where a profile
 * mentions one — in its name or bio — since profiles have no field of their
 * own for it.
 */
export default function Organisers() {
  const loaded = useAdminData(() => admin.organisers());
  const invitations = useAdminData(() => admin.organiserInvitations());
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<AccountRole | 'all'>('organiser');
  const [state, setState] = useState<'all' | 'active' | 'suspended'>('all');
  // The composer, while open; a fresh key per opening starts a fresh letter.
  const [composing, setComposing] = useState<{ key: number; start?: OrganiserComposeStart } | null>(
    null,
  );
  const compose = (start?: OrganiserComposeStart) => setComposing({ key: Date.now(), start });

  const rows = useMemo(
    () =>
      (loaded.data?.accounts ?? []).filter(
        (account) =>
          (role === 'all' || account.role === role) &&
          (state === 'all' || account.suspended === (state === 'suspended')) &&
          matches(query, [account.name, account.email, account.bio, account.city, account.instagram]),
      ),
    [loaded.data, query, role, state],
  );

  const columns: Column<AccountRow>[] = [
    {
      key: 'name',
      title: 'Account',
      flex: 2.4,
      render: (account) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {account.name || account.email || account.uid}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {account.email}
          </Text>
        </View>
      ),
    },
    { key: 'role', title: 'Role', flex: 1, render: (account) => ROLE_LABELS[account.role] },
    { key: 'registered', title: 'Registered', flex: 1.1, render: (account) => formatDate(account.createdAt) },
    { key: 'events', title: 'Events', flex: 0.7, render: (account) => String(account.events) },
    { key: 'enquiries', title: 'Enquiries', flex: 0.8, render: (account) => String(account.enquiries) },
    {
      key: 'state',
      title: 'Status',
      flex: 1,
      render: (account) =>
        account.suspended ? <Status label="Suspended" tone="warn" /> : <Status label="Active" />,
    },
  ];

  return (
    <Page
      title="Organisers"
      subtitle="Registered accounts, newest first."
      actions={composing ? null : <Button label="Send Invitation" onPress={() => compose()} />}>
      {composing ? (
        <OrganiserInviteComposer
          key={composing.key}
          start={composing.start}
          onClose={() => setComposing(null)}
          onSent={invitations.reload}
        />
      ) : null}
      <View style={styles.filters}>
        <SearchBox value={query} onChange={setQuery} placeholder="Search by name, email or organisation…" />
        <View style={adminStyles.row}>
          <Filter label="Role" options={ROLE_OPTIONS} value={role} onChange={setRole} />
          <Filter label="Status" options={STATE_OPTIONS} value={state} onChange={setState} />
        </View>
      </View>
      <LoadState loaded={loaded}>
        {(data) => (
          <>
            <Text variant="caption" color={Colors.inkMuted}>
              {rows.length} of {data.accounts.length} accounts
            </Text>
            <Table
              columns={columns}
              rows={rows}
              rowKey={(account) => account.uid}
              hrefFor={(account) => `/admin/organisers/${account.uid}`}
              empty="No accounts match."
            />
          </>
        )}
      </LoadState>
      <InvitationHistory loaded={invitations} onSendAgain={compose} />
    </Page>
  );
}

/**
 * Every organiser invitation sent from here, newest first, with what became
 * of each email. Sending again opens the composer for the same person.
 */
function InvitationHistory({
  loaded,
  onSendAgain,
}: {
  loaded: Loaded<{ invitations: OrganiserInvitationRow[] }>;
  onSendAgain: (start: OrganiserComposeStart) => void;
}) {
  const columns: Column<OrganiserInvitationRow>[] = [
    {
      key: 'to',
      title: 'Recipient',
      flex: 2.2,
      render: (row) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {row.name || row.to}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {row.to}
          </Text>
        </View>
      ),
    },
    { key: 'sender', title: 'From', flex: 0.9, render: (row) => row.sender || '—' },
    {
      key: 'status',
      title: 'Status',
      flex: 1.3,
      render: (row) => (
        <View>
          <Status label={SEND_LABELS[row.status]} tone={SEND_TONES[row.status]} />
          {row.existingAccount ? <Text variant="caption">Had an account</Text> : null}
        </View>
      ),
    },
    { key: 'at', title: 'Sent', flex: 1.3, render: (row) => formatDate(row.at, true) },
    {
      key: 'actions',
      title: '',
      flex: 1.1,
      render: (row) => (
        <Button
          variant="secondary"
          label={row.status === 'failed' ? 'Try again' : 'Send again'}
          onPress={() => onSendAgain({ email: row.to, recipientName: row.name, senderName: row.sender })}
          style={adminStyles.smallButton}
        />
      ),
    },
  ];

  return (
    <Section title="Invitation history">
      <LoadState loaded={loaded}>
        {(data) => (
          <Table
            columns={columns}
            rows={data.invitations}
            rowKey={(row) => row.id}
            empty="No organiser invitations yet."
          />
        )}
      </LoadState>
    </Section>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.md },
});
