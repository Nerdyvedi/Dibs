import Head from 'expo-router/head';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { D, DFonts } from '@/constants/discovery';
import { useAuth } from '@/state/auth';
import { useSignInPrompt } from '@/state/discovery';

type Period = 'upcoming' | 'past';

const PERIODS: { value: Period; label: string }[] = [
  { value: 'upcoming', label: 'Upcoming' },
  { value: 'past', label: 'Past' },
];

const EMPTY: Record<Period, { title: string; body: string }> = {
  upcoming: {
    title: 'No upcoming reservations',
    body: 'When an organiser books one of your spaces, the reservation will appear here.',
  },
  past: {
    title: 'No past reservations',
    body: 'Events that have taken place in your spaces will be listed here.',
  },
};

/**
 * Hosting › My Reservations: bookings of this account's spaces, upcoming and
 * past. Reservations do not exist yet, so each list shows its empty state.
 */
export default function ReservationsScreen() {
  const { user } = useAuth();
  const requestSignIn = useSignInPrompt();
  const [period, setPeriod] = useState<Period>('upcoming');

  return (
    <>
      <Head>
        <title>My reservations — Dibs</title>
      </Head>

      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="My reservations"
          subtitle="Bookings of your spaces, upcoming and past."
        />

        {user ? (
          <>
            <View role="tablist" aria-label="Reservations" style={styles.tabs}>
              {PERIODS.map(({ value, label }) => {
                const selected = period === value;
                return (
                  <Pressable
                    key={value}
                    role="tab"
                    aria-selected={selected}
                    onPress={() => setPeriod(value)}
                    style={[styles.tab, selected && styles.tabSelected]}>
                    <Text style={[styles.tabText, selected && styles.tabTextSelected]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <View role="tabpanel">
              <EmptyState title={EMPTY[period].title} body={EMPTY[period].body} />
            </View>
          </>
        ) : (
          <EmptyState
            title="Sign in to see your reservations"
            body="Your reservations are kept with your Dibs account."
            action="Sign in"
            onAction={() => requestSignIn({ title: 'Sign in to see your reservations' })}
          />
        )}
      </DiscoveryPage>
    </>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 8,
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: D.line,
  },
  tab: {
    minHeight: 40,
    justifyContent: 'center',
    paddingHorizontal: 14,
    borderRadius: 40,
  },
  tabSelected: {
    backgroundColor: D.soft,
  },
  tabText: {
    fontFamily: DFonts.medium,
    fontSize: 14,
    lineHeight: 20,
    color: D.muted,
  },
  tabTextSelected: {
    fontFamily: DFonts.semi,
    color: D.ink,
  },
});
