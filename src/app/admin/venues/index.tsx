import { router, useLocalSearchParams, type Href } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, View } from 'react-native';

import {
  adminStyles,
  Button,
  Filter,
  LoadState,
  matches,
  Page,
  SearchBox,
  Status,
  Table,
  type Column,
} from '@/components/admin/ui';
import { useAdminVenues, type AdminVenue } from '@/components/admin/use-admin-venues';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { formatDate } from '@/lib/admin';

type StatusFilter = 'all' | 'claimed' | 'unclaimed' | 'invited' | 'archived';
type SourceFilter = 'all' | 'catalogue' | 'admin';

const STATUS_OPTIONS = [
  { value: 'all', label: 'All listed' },
  { value: 'claimed', label: 'Claimed' },
  { value: 'unclaimed', label: 'Unclaimed' },
  { value: 'invited', label: 'Invited' },
  { value: 'archived', label: 'Archived' },
] as const;

const SOURCE_OPTIONS = [
  { value: 'all', label: 'Any' },
  { value: 'catalogue', label: 'Research catalogue' },
  { value: 'admin', label: 'Added here' },
] as const;

function keep(venue: AdminVenue, status: StatusFilter, source: SourceFilter): boolean {
  if (status === 'archived' ? !venue.archived : venue.archived) return false;
  if (status === 'claimed' && !venue.claim) return false;
  if (status === 'unclaimed' && venue.claim) return false;
  if (status === 'invited' && !venue.liveInvite) return false;
  if (source !== 'all' && (venue.origin ?? 'catalogue') !== source) return false;
  return true;
}

export default function Venues() {
  const params = useLocalSearchParams<{ status?: string; q?: string }>();
  const loaded = useAdminVenues();
  const [query, setQuery] = useState(typeof params.q === 'string' ? params.q : '');
  const [status, setStatus] = useState<StatusFilter>(
    STATUS_OPTIONS.some((o) => o.value === params.status) ? (params.status as StatusFilter) : 'all',
  );
  const [source, setSource] = useState<SourceFilter>('all');

  const rows = useMemo(
    () =>
      loaded.venues.filter(
        (venue) =>
          keep(venue, status, source) &&
          matches(query, [
            venue.name,
            venue.id,
            venue.neighborhood,
            venue.display_type,
            venue.address,
            venue.contact,
            venue.claim?.ownerEmail,
            ...venue.advertised_event_uses,
            ...(venue.amenities ?? []),
          ]),
      ),
    [loaded.venues, query, status, source],
  );

  const columns: Column<AdminVenue>[] = [
    {
      key: 'name',
      title: 'Venue',
      flex: 2.4,
      render: (venue) => (
        <View>
          <Text variant="bodyStrong" numberOfLines={1}>
            {venue.name}
          </Text>
          <Text variant="caption" numberOfLines={1}>
            {[venue.neighborhood, venue.display_type || venue.type].filter(Boolean).join(' · ')}
          </Text>
        </View>
      ),
    },
    {
      key: 'claim',
      title: 'Ownership',
      flex: 1.8,
      render: (venue) =>
        venue.claim ? (
          <View>
            <Status label="Claimed" tone="done" />
            <Text variant="caption" numberOfLines={1}>
              {venue.claim.ownerEmail || venue.claim.ownerId}
            </Text>
          </View>
        ) : venue.liveInvite ? (
          <View>
            <Status label="Invited" tone="live" />
            <Text variant="caption" numberOfLines={1}>
              until {formatDate(venue.liveInvite.expiresAt)}
            </Text>
          </View>
        ) : (
          <Status label="Unclaimed" />
        ),
    },
    { key: 'enquiries', title: 'Enquiries', flex: 0.8, render: (venue) => String(venue.enquiryCount) },
    { key: 'events', title: 'Events', flex: 0.7, render: (venue) => String(venue.eventCount) },
    {
      key: 'listing',
      title: 'Listing',
      flex: 1,
      render: (venue) =>
        venue.archived ? (
          <Status label="Archived" tone="ended" />
        ) : (
          <Text variant="caption">{venue.origin === 'admin' ? 'Added here' : 'Catalogue'}</Text>
        ),
    },
  ];

  return (
    <Page
      title="Venues"
      subtitle="Every venue on Dibs, as the team keeps it. Open one to edit, invite its owner or archive it."
      actions={<Button label="Add venue" onPress={() => router.push('/admin/venues/new' as Href)} />}>
      <View style={styles.filters}>
        <SearchBox
          value={query}
          onChange={setQuery}
          placeholder="Search by name, area, tag, email…"
        />
        <View style={adminStyles.row}>
          <Filter label="Status" options={STATUS_OPTIONS} value={status} onChange={setStatus} />
          <Filter label="Source" options={SOURCE_OPTIONS} value={source} onChange={setSource} />
        </View>
      </View>
      <LoadState loaded={loaded}>
        {() => (
          <>
            <Text variant="caption" color={Colors.inkMuted}>
              {rows.length} of {loaded.venues.length} venues
            </Text>
            <Table
              columns={columns}
              rows={rows}
              rowKey={(venue) => venue.id}
              hrefFor={(venue) => `/admin/venues/${venue.id}`}
              empty="No venues match."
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
