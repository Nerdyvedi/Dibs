import { useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { SpaceCard } from '@/components/space-card';
import { D, DISCOVERY_MAX_WIDTH, useDiscoveryLayout } from '@/constants/discovery';
import { useMySpaces } from '@/hooks/use-spaces';
import { useAuth } from '@/state/auth';

/**
 * Hosting › My Spaces: the spaces this account has claimed or listed. Each
 * opens the existing listing editor; listing a new one uses the existing flow.
 */
export default function MySpacesScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const layout = useDiscoveryLayout();
  const { columnGap, rowGap, gutter } = layout;
  // Fewer, wider cards than Explore's: these carry more text than a photo.
  const columns = Math.max(1, layout.columns - 1);
  const { data: spaces, loading, error } = useMySpaces(user?.uid);

  // As in the venue grid: measured, with an estimate for the first frame.
  const [measured, setMeasured] = useState<number | null>(null);
  const available = measured ?? Math.min(layout.width, DISCOVERY_MAX_WIDTH) - gutter * 2;
  const cardWidth = Math.floor((available - columnGap * (columns - 1)) / columns);

  const count = spaces.length;

  return (
    <>
      <Head>
        <title>My spaces — Dibs</title>
      </Head>

      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="My spaces"
          subtitle="The spaces you’ve claimed on Dibs."
          count={loading || count === 0 ? undefined : `${count} space${count === 1 ? '' : 's'}`}
        />

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator color={D.ink} accessibilityLabel="Loading your spaces" />
          </View>
        ) : error && count === 0 ? (
          <EmptyState title="Couldn’t load your spaces" body={error} />
        ) : count > 0 ? (
          <View
            role="list"
            aria-label="Your spaces"
            onLayout={(event) => setMeasured(event.nativeEvent.layout.width)}
            style={[styles.grid, { columnGap, rowGap }]}>
            {spaces.map((space) => (
              <View key={space.id} role="listitem" style={{ width: cardWidth }}>
                <SpaceCard space={space} onPress={() => router.push(`/host/listing/${space.id}`)} />
              </View>
            ))}
          </View>
        ) : (
          <EmptyState
            title="No spaces yet"
            body="Claim or list your space and it will appear here, ready to manage."
            action="List your space"
            onAction={() => router.push('/list-your-space')}
          />
        )}
      </DiscoveryPage>
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    paddingVertical: 84,
    alignItems: 'center',
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
});
