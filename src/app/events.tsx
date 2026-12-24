import { Stack, useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing, StatusTints } from '@/constants/theme';
import {
  CATEGORY_LABELS,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_TINTS,
  PROFILE,
  VENDOR_LABELS,
} from '@/data/mock';
import { usePublicEvents } from '@/hooks/use-events';
import { eventStatus } from '@/types';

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
              Published in {PROFILE.city}. Some are confirmed; some are still looking for a
              space, and anyone with one can offer.
            </Text>
          </View>
        }
        renderItem={({ item }) => (
          <Card style={styles.card} onPress={() => router.push(`/event/${item.id}`)}>
            <View style={styles.badges}>
              {/*
                First, because it is the thing a reader can act on. An event
                still looking for a host is an open invitation to anyone with a
                space; one that is confirmed is an invitation to turn up.
              */}
              <Badge
                label={EVENT_STATUS_LABELS[eventStatus(item)]}
                tint={EVENT_STATUS_TINTS[eventStatus(item)]}
              />
              <Badge label={`📅 ${item.date}`} tint={StatusTints.flat} />
              {item.ticketPrice ? <Badge label={item.ticketPrice} /> : <Badge label="Free" tint={StatusTints.approved} />}
            </View>
            <Text variant="spaceName" style={styles.title}>
              {item.title}
            </Text>
            <Text variant="caption">
              {item.venueName
                ? `${item.venueName} · `
                : item.nearLabel
                  ? `Near ${item.nearLabel} · `
                  : ''}
              {item.time} · by{' '}
              <Text
                variant="caption"
                accessibilityRole="link"
                accessibilityLabel={`View ${item.organizerName}'s profile`}
                color={Colors.eyebrow}
                onPress={() => router.push(`/organisers/${item.organizerId}`)}>
                {item.organizerName}
              </Text>
            </Text>
            {(item.wantedCategories?.length ?? 0) > 0 && (
              <Text variant="caption">
                Wants a {item.wantedCategories!.map((c) => CATEGORY_LABELS[c].toLowerCase()).join(' or ')}
              </Text>
            )}
            {(item.wantedVendors?.length ?? 0) > 0 && (
              <Text variant="caption">
                Also wants: {item.wantedVendors!.map((v) => VENDOR_LABELS[v]).join(', ')}
              </Text>
            )}
          </Card>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="body" color={error ? Colors.eyebrow : Colors.inkMuted}>
                {error ?? 'Nothing published yet. Plan an event and post it — it can go up before you have a venue.'}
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
