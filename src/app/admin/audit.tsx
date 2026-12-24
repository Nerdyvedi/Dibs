import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  Button,
  Filter,
  LinkText,
  LoadState,
  matches,
  Page,
  SearchBox,
  Table,
  useAdminData,
  type Column,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Spacing } from '@/constants/theme';
import { admin, formatDate, type AuditEntry } from '@/lib/admin';

const KIND_OPTIONS = [
  { value: 'all', label: 'Everything' },
  { value: 'venue', label: 'Venues' },
  { value: 'invitation', label: 'Invitations' },
  { value: 'account', label: 'Accounts' },
] as const;

const ACTION_LABELS: Record<string, string> = {
  'venue.create': 'Venue created',
  'venue.update': 'Listing updated',
  'venue.archive': 'Venue archived',
  'venue.restore': 'Venue restored',
  'venue.photo_upload': 'Photo uploaded',
  'invitation.create': 'Invitation generated',
  'invitation.revoke': 'Invitation revoked',
  'invitation.regenerate': 'Invitation regenerated',
  'invitation.email': 'Invitation emailed',
  'organiser_invitation.email': 'Organiser invited',
  'account.suspend': 'Account suspended',
  'account.reactivate': 'Account reactivated',
};

function targetHref(entry: AuditEntry): string | null {
  if (entry.targetType === 'venue') return `/admin/venues/${entry.targetId}`;
  if (entry.targetType === 'account') return `/admin/organisers/${entry.targetId}`;
  return null;
}

/** What the two administrators did, newest first. Written by the server only. */
export default function Audit() {
  const loaded = useAdminData(() => admin.auditLogs());
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<string>('all');

  const rows = useMemo(
    () =>
      (loaded.data?.entries ?? []).filter(
        (entry) =>
          (kind === 'all' || entry.targetType === kind) &&
          matches(query, [entry.summary, entry.actorEmail, entry.targetId, ACTION_LABELS[entry.action]]),
      ),
    [loaded.data, query, kind],
  );

  const columns: Column<AuditEntry>[] = [
    { key: 'at', title: 'When', flex: 1.2, render: (entry) => formatDate(entry.at, true) },
    { key: 'action', title: 'Action', flex: 1.3, render: (entry) => ACTION_LABELS[entry.action] ?? entry.action },
    {
      key: 'summary',
      title: 'What',
      flex: 2.4,
      render: (entry) => {
        const href = targetHref(entry);
        const fields = Array.isArray(entry.details?.fields) ? (entry.details.fields as string[]) : [];
        return (
          <View>
            {href ? <LinkText href={href}>{entry.summary || entry.targetId}</LinkText> : <Text variant="body">{entry.summary}</Text>}
            {fields.length > 0 ? <Text variant="caption">Changed: {fields.join(', ')}</Text> : null}
          </View>
        );
      },
    },
    { key: 'actor', title: 'By', flex: 1.5, render: (entry) => entry.actorEmail },
  ];

  return (
    <Page
      title="Audit logs"
      subtitle="The latest 500 administrative actions."
      actions={<Button variant="secondary" label="Refresh" onPress={loaded.reload} />}>
      <View style={styles.filters}>
        <SearchBox value={query} onChange={setQuery} placeholder="Search actions…" />
        <Filter label="Show" options={KIND_OPTIONS} value={kind} onChange={setKind} />
      </View>
      <LoadState loaded={loaded}>
        {() => <Table columns={columns} rows={rows} rowKey={(entry) => entry.id} empty="Nothing recorded yet." />}
      </LoadState>
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.md },
});
