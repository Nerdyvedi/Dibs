import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing, StatusTints } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { usePublicEvents } from '@/hooks/use-events';

/**
 * What's on, as a secondary surface rather than the front door.
 *
 * The product is venue-finding for organizers; this exists because an event
 * someone published is worth being able to find, and because it is the natural
 * place to send a visitor who arrived on one event's link. It is a stack route
 * rather than a tab for the same reason — reachable, not prominent.
 */
export default function EventsScreen() {
  const router = useRouter();
  const { data: events, loading, error } = usePublicEvents(PROFILE.city);

  return (
    <Screen>
      <Stack.Screen options={{ title: 'What’s on' }} />

      <FlatList
        data={events}
        keyExtractor={(event) => event.id}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <PageNav />
            <Text variant="display">What’s on ✦</Text>
            <Text variant="caption" style={styles.subtitle}>
              Events organizers have published in {PROFILE.city}.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => router.push(`/event/${item.id}`)}>
            <View style={styles.badges}>
              <Badge label={`📅 ${item.date}`} tint={StatusTints.flat} />
              {item.ticketPrice ? <Badge label={item.ticketPrice} /> : <Badge label="Free" tint={StatusTints.approved} />}
            </View>
            <Text variant="spaceName" style={styles.title}>
              {item.title}
            </Text>
            <Text variant="caption">
              {item.venueName ? `${item.venueName} · ` : ''}
              {item.time} · by {item.organizerName}
            </Text>
          </Card>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="body" color={error ? Colors.accent : Colors.inkMuted}>
                {error ?? 'Nothing published yet. Find a space and run the first one.'}
              </Text>
            )}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
    maxWidth: MaxFormWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  card: {
    gap: Spacing.xs,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  title: {
    marginTop: Spacing.xs,
  },
  separator: {
    height: Spacing.md,
  },
  empty: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
});
