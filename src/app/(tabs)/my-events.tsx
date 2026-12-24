import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { ActivityIndicator, StyleSheet, Text } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { CardGrid } from '@/components/organiser/card-grid';
import { EventCard } from '@/components/organiser/event-card';
import { D, DFonts } from '@/constants/discovery';
import { useOrganizerEvents } from '@/hooks/use-events';
import { useAuth } from '@/state/auth';

/**
 * Profile › My Events: every event this account has published, invite-only
 * ones included — those are marked, because only this page and the people
 * holding the link ever see them. Public ones also appear on My Profile.
 */
export default function MyEventsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: events, loading, error } = useOrganizerEvents(user?.uid);

  // Soonest first is what the organiser is working on; past ones follow.
  const today = new Date().toISOString().slice(0, 10);
  const upcoming = events.filter((event) => event.dateISO >= today);
  const past = events.filter((event) => event.dateISO < today).reverse();
  const sorted = [...upcoming, ...past];

  return (
    <>
      <Head>
        <title>My Events — Dibs</title>
      </Head>
      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="My Events"
          subtitle="Events you’ve published. Public events also appear on your profile."
          count={events.length > 0 ? `${events.length} event${events.length === 1 ? '' : 's'}` : ''}
        />

        {loading ? (
          <ActivityIndicator color={D.ink} style={styles.loading} />
        ) : error ? (
          <Text style={styles.error}>{error}</Text>
        ) : sorted.length === 0 ? (
          <EmptyState
            title="No events yet"
            body="When you publish an event, it will appear here."
            action="Explore spaces"
            onAction={() => router.navigate('/')}
          />
        ) : (
          <CardGrid
            items={sorted}
            keyOf={(event) => event.id}
            accessibilityLabel="Your events"
            minColumns={2}
            renderItem={(event, compact) => (
              <EventCard
                event={event}
                compact={compact}
                badge={
                  event.visibility === 'invite'
                    ? 'Invite only'
                    : event.dateISO < today
                      ? 'Past'
                      : undefined
                }
                onOpen={() => router.push(`/event/${event.id}`)}
              />
            )}
          />
        )}
      </DiscoveryPage>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 40,
  },
  error: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    color: '#b3261e',
  },
});
