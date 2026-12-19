import { View } from 'react-native';

import { Text } from '@/components/ui/text';
import { ENQUIRY_STATUS_LABELS, formatDate, STAGE_LABELS, type EnquiryRow, type EventRow } from '@/lib/admin';

import { LinkText, Status, Table, type Column } from './ui';

/**
 * Enquiries and events, as every admin page that lists them shows them.
 */
export function EnquiryTable({ rows, showVenue = false }: { rows: EnquiryRow[]; showVenue?: boolean }) {
  const columns: Column<EnquiryRow>[] = [
    {
      key: 'title',
      title: 'Enquiry',
      flex: 2,
      render: (row) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {row.title || 'Untitled'}
          </Text>
          <Text variant="caption">
            {row.kind === 'concierge' ? 'Asked Dibs to plan it' : 'Asked the venue'}
            {row.headcount ? ` · ${row.headcount} people` : ''}
            {row.date ? ` · ${row.date}` : ''}
          </Text>
        </View>
      ),
    },
    {
      key: 'organiser',
      title: 'Organiser',
      flex: 1.4,
      render: (row) =>
        row.organizerId ? (
          <LinkText href={`/admin/organisers/${row.organizerId}`}>{row.organizerName || 'Organiser'}</LinkText>
        ) : (
          '—'
        ),
    },
    ...(showVenue
      ? [
          {
            key: 'venue',
            title: 'Venue',
            flex: 1.4,
            render: (row: EnquiryRow) =>
              row.venueId ? (
                <LinkText href={`/admin/venues/${row.venueId}`}>{row.venueName || row.venueId}</LinkText>
              ) : (
                '—'
              ),
          },
        ]
      : []),
    {
      key: 'status',
      title: 'Status',
      flex: 1,
      render: (row) => (
        <Status
          label={ENQUIRY_STATUS_LABELS[row.status] ?? row.status}
          tone={
            ['approved', 'booked'].includes(row.status)
              ? 'done'
              : ['declined', 'closed'].includes(row.status)
                ? 'ended'
                : 'live'
          }
        />
      ),
    },
    { key: 'updated', title: 'Last update', flex: 1, render: (row) => formatDate(row.updatedAt) },
  ];
  return <Table columns={columns} rows={rows} rowKey={(row) => `${row.kind}-${row.id}`} empty="No enquiries." />;
}

export function EventTable({ rows }: { rows: EventRow[] }) {
  const columns: Column<EventRow>[] = [
    {
      key: 'title',
      title: 'Event',
      flex: 2,
      render: (row) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {row.title || 'Untitled'}
          </Text>
          <Text variant="caption">{[row.dateISO, row.time].filter(Boolean).join(' · ')}</Text>
        </View>
      ),
    },
    { key: 'organiser', title: 'Organiser', flex: 1.4, render: (row) => row.organizerName || '—' },
    { key: 'stage', title: 'Status', flex: 1, render: (row) => STAGE_LABELS[row.stage] ?? row.stage },
    { key: 'created', title: 'Created', flex: 1, render: (row) => formatDate(row.createdAt) },
  ];
  return (
    <Table
      columns={columns}
      rows={rows}
      rowKey={(row) => row.id}
      hrefFor={(row) => `/admin/events/${row.id}`}
      empty="No events."
    />
  );
}

