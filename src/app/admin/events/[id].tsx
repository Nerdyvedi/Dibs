import { useLocalSearchParams } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { EnquiryTable } from '@/components/admin/tables';
import {
  Card,
  LinkText,
  LoadState,
  Notice,
  Page,
  Section,
  useAdminData,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { admin, formatDate, STAGE_LABELS } from '@/lib/admin';

export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const loaded = useAdminData(() => admin.events());

  return (
    <LoadState loaded={loaded}>
      {(data) => {
        const event = data.events.find((row) => row.id === id);
        if (!event) {
          return (
            <Page title="Event not found" back={{ href: '/admin/events', label: 'Events' }}>
              <Notice tone="error">There is no event with the id “{id}”.</Notice>
            </Page>
          );
        }
        const enquiries = data.enquiries.filter(
          (row) => row.eventId === event.id || (event.threadId && row.id === event.threadId),
        );
        return (
          <Page
            title={event.title || 'Untitled event'}
            subtitle={STAGE_LABELS[event.stage] ?? event.stage}
            back={{ href: '/admin/events', label: 'Events' }}>
            <Section title="Details">
              <Card>
                <Row label="Organiser">
                  {event.organizerId ? (
                    <LinkText href={`/admin/organisers/${event.organizerId}`}>
                      {event.organizerName || event.organizerId}
                    </LinkText>
                  ) : (
                    '—'
                  )}
                </Row>
                <Row label="Venue">
                  {event.venueId ? (
                    <LinkText href={`/admin/venues/${event.venueId}`}>
                      {event.venueName || event.venueId}
                    </LinkText>
                  ) : (
                    'No venue yet'
                  )}
                </Row>
                <Row label="When">{[event.dateISO, event.time].filter(Boolean).join(' · ') || '—'}</Row>
                <Row label="Type">{event.kind ?? '—'}</Row>
                <Row label="Where">{event.neighbourhood || '—'}</Row>
                <Row label="Capacity">{event.capacity != null ? String(event.capacity) : '—'}</Row>
                <Row label="Visibility">{event.visibility === 'invite' ? 'Invite only' : 'Public'}</Row>
                <Row label="Created">{formatDate(event.createdAt, true)}</Row>
                <Row label="Description">{event.description || '—'}</Row>
              </Card>
            </Section>
            <Section title={`Venue enquiries (${enquiries.length})`}>
              <EnquiryTable rows={enquiries} showVenue />
            </Section>
          </Page>
        );
      }}
    </LoadState>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.row}>
      <Text variant="label" color={Colors.inkMuted} style={styles.label}>
        {label}
      </Text>
      <View style={styles.value}>
        {typeof children === 'string' ? <Text variant="body">{children}</Text> : children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  label: { width: 140 },
  value: { flex: 1, minWidth: 200 },
});
