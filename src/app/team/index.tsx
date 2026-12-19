import { Stack, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { requestTitle, requestWhen, StatusBadge } from '@/components/concierge-status';
import { PageNav } from '@/components/page-nav';
import { TeamGate } from '@/components/team-gate';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { useAllConciergeRequests } from '@/hooks/use-concierge';
import { CONCIERGE_STATUSES, STATUS_LABELS, type ConciergeStatus } from '@/lib/concierge-model';
import { useAuth } from '@/state/auth';

type Filter = 'open' | ConciergeStatus;

/** Everything not booked or closed: the team's live work. */
const OPEN: ConciergeStatus[] = ['submitted', 'planning', 'awaiting_decision'];

/** The team's queue of concierge requests. */
export default function TeamConsoleScreen() {
  return (
    <Screen scroll contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Team console' }} />
      <PageNav />
      <Text variant="display">Concierge requests</Text>
      <TeamGate>
        {() => (
          <>
            <InvitationsLink />
            <Queue />
          </>
        )}
      </TeamGate>
    </Screen>
  );
}

/** The venue-owner invitations tool, beside the concierge queue. */
function InvitationsLink() {
  const router = useRouter();
  return (
    <Pressable accessibilityRole="link" onPress={() => router.push('/team/invitations')}>
      <Text variant="bodyStrong" color={Colors.eyebrow}>
        Venue invitations →
      </Text>
    </Pressable>
  );
}

function Queue() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: requests, loading, error } = useAllConciergeRequests(true);
  const [filter, setFilter] = useState<Filter>('open');
  const [mineOnly, setMineOnly] = useState(false);

  const counts = useMemo(() => {
    const byStatus = Object.fromEntries(CONCIERGE_STATUSES.map((status) => [status, 0])) as Record<
      ConciergeStatus,
      number
    >;
    for (const request of requests) byStatus[request.status] += 1;
    return byStatus;
  }, [requests]);

  const shown = requests.filter(
    (request) =>
      (filter === 'open' ? OPEN.includes(request.status) : request.status === filter) &&
      (!mineOnly || request.assigneeId === user?.uid),
  );

  if (loading) return <ActivityIndicator color={Colors.ink} style={styles.loading} />;
  if (error) {
    return (
      <Text variant="body" color={Colors.eyebrow}>
        {error}
      </Text>
    );
  }

  return (
    <View style={styles.queue}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters}>
        <Pill
          label={`Open · ${OPEN.reduce((sum, status) => sum + counts[status], 0)}`}
          selected={filter === 'open'}
          onPress={() => setFilter('open')}
        />
        {CONCIERGE_STATUSES.map((status) => (
          <Pill
            key={status}
            label={`${STATUS_LABELS[status]} · ${counts[status]}`}
            selected={filter === status}
            onPress={() => setFilter(status)}
          />
        ))}
        <Pill label="Assigned to me" selected={mineOnly} onPress={() => setMineOnly((on) => !on)} />
      </ScrollView>

      {shown.length === 0 ? (
        <Text variant="body" color={Colors.inkMuted}>
          Nothing here.
        </Text>
      ) : (
        shown.map((request) => (
          <Card key={request.id} style={styles.row} onPress={() => router.push(`/team/${request.id}`)}>
            <View style={styles.rowTop}>
              <StatusBadge status={request.status} />
              <Text variant="caption">
                {request.assigneeName ? `→ ${request.assigneeName}` : 'Unassigned'}
              </Text>
            </View>
            <Text variant="heading">{requestTitle(request)}</Text>
            <Text variant="caption">
              {requestWhen(request)}
              {request.nearLabel ? ` · near ${request.nearLabel}` : ''} · {request.organizerName}
            </Text>
            {request.createdAt && (
              <Text variant="caption" color={Colors.inkFaint}>
                Submitted {request.createdAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}
              </Text>
            )}
          </Card>
        ))
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  queue: {
    gap: Spacing.md,
  },
  filters: {
    gap: Spacing.sm,
    paddingBottom: Spacing.xs,
  },
  row: {
    gap: Spacing.xs,
  },
  rowTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
});
