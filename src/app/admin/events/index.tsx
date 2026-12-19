import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EnquiryTable } from '@/components/admin/tables';
import {
  adminStyles,
  Filter,
  LoadState,
  matches,
  Page,
  SearchBox,
  Table,
  useAdminData,
  type Column,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { admin, STAGE_LABELS, type EventRow } from '@/lib/admin';

const VIEW_OPTIONS = [
  { value: 'events', label: 'Events' },
  { value: 'enquiries', label: 'Enquiries' },
] as const;

const KIND_OPTIONS = [
  { value: 'all', label: 'Any' },
  { value: 'party', label: 'Party' },
  { value: 'meeting', label: 'Meeting' },
  { value: 'workshop', label: 'Workshop' },
  { value: 'other', label: 'Other' },
] as const;

const WHEN_OPTIONS = [
  { value: 'all', label: 'Any date' },
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
] as const;

const VENUE_OPTIONS = [
  { value: 'all', label: 'Any' },
  { value: 'booked', label: 'At a venue' },
  { value: 'none', label: 'No venue yet' },
] as const;

const STAGE_OPTIONS = [
  { value: 'all', label: 'Any' },
  ...Object.entries(STAGE_LABELS).map(([value, label]) => ({ value, label })),
] as const;

function todayISO(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

export default function Events() {
  const params = useLocalSearchParams<{ view?: string }>();
  const loaded = useAdminData(() => admin.events());
  const [view, setView] = useState<'events' | 'enquiries'>(params.view === 'enquiries' ? 'enquiries' : 'events');
  const [query, setQuery] = useState('');
  const [kind, setKind] = useState<string>('all');
  const [when, setWhen] = useState<string>('all');
  const [venue, setVenue] = useState<string>('all');
  const [stage, setStage] = useState<string>('all');

  const events = useMemo(() => {
    const today = todayISO();
    return (loaded.data?.events ?? []).filter(
      (event) =>
        (kind === 'all' || event.kind === kind) &&
        (stage === 'all' || event.stage === stage) &&
        (venue === 'all' || (venue === 'booked') === Boolean(event.venueId)) &&
        (when === 'all' ||
          (event.dateISO && (when === 'upcoming' ? event.dateISO >= today : event.dateISO < today))) &&
        matches(query, [event.title, event.organizerName, event.venueName, event.venueId, event.neighbourhood]),
    );
  }, [loaded.data, query, kind, when, venue, stage]);

  const enquiries = useMemo(
    () =>
      (loaded.data?.enquiries ?? []).filter((row) =>
        matches(query, [row.title, row.organizerName, row.venueName, row.status]),
      ),
    [loaded.data, query],
  );

  const columns: Column<EventRow>[] = [
    {
      key: 'title',
      title: 'Event',
      flex: 2.2,
      render: (event) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {event.title || 'Untitled'}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {[event.kind, event.visibility === 'invite' ? 'invite only' : null].filter(Boolean).join(' · ')}
          </Text>
        </View>
      ),
    },
    {
      key: 'organiser',
      title: 'Organiser',
      flex: 1.4,
      render: (event) => event.organizerName || '—',
    },
    {
      key: 'venue',
      title: 'Venue',
      flex: 1.4,
      render: (event) => event.venueName || event.venueId || '—',
    },
    {
      key: 'date',
      title: 'Date',
      flex: 1.1,
      render: (event) => [event.dateISO, event.time].filter(Boolean).join(' · ') || '—',
    },
    { key: 'stage', title: 'Status', flex: 1, render: (event) => STAGE_LABELS[event.stage] ?? event.stage },
  ];

  return (
    <Page title="Events" subtitle="Every organiser’s events, and every enquiry about one.">
      <View style={styles.filters}>
        <View style={adminStyles.row}>
          <Filter label="Show" options={VIEW_OPTIONS} value={view} onChange={setView} />
        </View>
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder={view === 'events' ? 'Search by title, organiser or venue…' : 'Search enquiries…'}
        />
        {view === 'events' ? (
          <View style={adminStyles.row}>
            <Filter label="Type" options={KIND_OPTIONS} value={kind} onChange={setKind} />
            <Filter label="Date" options={WHEN_OPTIONS} value={when} onChange={setWhen} />
            <Filter label="Venue" options={VENUE_OPTIONS} value={venue} onChange={setVenue} />
            <Filter label="Status" options={STAGE_OPTIONS} value={stage} onChange={setStage} />
          </View>
        ) : null}
      </View>
      <LoadState loaded={loaded}>
        {(data) =>
          view === 'events' ? (
            <>
              <Text variant="caption" color={Colors.inkMuted}>
                {events.length} of {data.events.length} events
              </Text>
              <Table
                columns={columns}
                rows={events}
                rowKey={(event) => event.id}
                hrefFor={(event) => `/admin/events/${event.id}`}
                empty="No events match."
              />
            </>
          ) : (
            <>
              <Text variant="caption" color={Colors.inkMuted}>
                {enquiries.length} of {data.enquiries.length} enquiries. Venue enquiries are
                organisers asking a venue; concierge ones are asking Dibs to plan an event.
              </Text>
              <EnquiryTable rows={enquiries} showVenue />
            </>
          )
        }
      </LoadState>
    </Page>
  );
}

const styles = StyleSheet.create({
  filters: { gap: Spacing.md },
});
