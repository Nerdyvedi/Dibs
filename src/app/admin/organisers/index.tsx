import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  adminStyles,
  Filter,
  LoadState,
  matches,
  Page,
  SearchBox,
  Status,
  Table,
  useAdminData,
  type Column,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { admin, formatDate, ROLE_LABELS, type AccountRole, type AccountRow } from '@/lib/admin';

const ROLE_OPTIONS = [
  { value: 'organiser', label: 'Organisers' },
  { value: 'owner', label: 'Venue owners' },
  { value: 'admin', label: 'Admins' },
  { value: 'all', label: 'Everyone' },
] as const;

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
  const [query, setQuery] = useState('');
  const [role, setRole] = useState<AccountRole | 'all'>('organiser');
  const [state, setState] = useState<'all' | 'active' | 'suspended'>('all');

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
    <Page title="Organisers" subtitle="Registered accounts, newest first.">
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
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.md },
});
