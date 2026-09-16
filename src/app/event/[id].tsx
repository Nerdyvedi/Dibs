import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import {
  Border,
  Colors,
  MaxFormWidth,
  Radii,
  Spacing,
  StatusTints,
  hardShadow,
} from '@/constants/theme';
import { useClaims, useEvent } from '@/hooks/use-events';
import { useAuth } from '@/state/auth';

/**
 * A published event, as someone sent the link sees it.
 *
 * Places remaining lead rather than capacity: what a person needs to know is
 * whether there is room, not how big the room is.
 */
export default function EventScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const { data: event, loading } = useEvent(id);
  const { data: claims } = useClaims(id);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Event' }} />
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  if (!event) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <PageNav />
        <Text variant="heading">This event isn’t around any more.</Text>
      </Screen>
    );
  }

  const taken = claims.length;
  const left = Math.max(0, event.capacity - taken);
  const full = left === 0;
  const isOrganizer = user?.uid === event.organizerId;

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: event.title }} />
      <PageNav />

      {event.photoUrl && (
        <View style={styles.hero}>
          <Image
            source={{ uri: event.photoUrl }}
            style={styles.photo}
            contentFit="cover"
            transition={150}
            accessibilityIgnoresInvertColors
          />
        </View>
      )}

      <View style={styles.badges}>
        {event.visibility === 'invite' && <Badge label="🔒 Invite only" tint={StatusTints.new} />}
        <Badge
          label={full ? 'Full' : `${left} left of ${event.capacity}`}
          tint={full ? StatusTints.declined : StatusTints.approved}
        />
        {event.ticketPrice ? <Badge label={event.ticketPrice} tint={StatusTints.flat} /> : null}
      </View>

      <Text variant="display" style={styles.title}>
        {event.title}
      </Text>

      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`View ${event.organizerName}'s profile`}
        onPress={() => router.push(`/user/${event.organizerId}`)}
        hitSlop={6}>
        <Text variant="body" color={Colors.eyebrow}>
          by {event.organizerName} →
        </Text>
      </Pressable>

      <Card style={styles.factCard} flat>
        <Text variant="bodyStrong">
          📅 {event.date} · {event.time}
        </Text>
        {event.venueName ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => event.venueId && router.push(`/space/${event.venueId}`)}
            hitSlop={6}>
            <Text variant="caption">
              📍 {event.venueName}
              {event.neighbourhood ? `, ${event.neighbourhood}` : ''}
            </Text>
          </Pressable>
        ) : null}
      </Card>

      {event.description ? (
        <Text variant="body" color={Colors.inkMuted} style={styles.description}>
          {event.description}
        </Text>
      ) : null}

      <Text variant="eyebrow" color={Colors.inkFaint} style={styles.sectionLabel}>
        {taken === 0 ? 'Nobody yet' : `${taken} coming`}
      </Text>
      {claims.length > 0 && (
        <View style={styles.badges}>
          {claims.map((claim) => (
            <Badge key={claim.uid} label={claim.name} />
          ))}
        </View>
      )}

      {isOrganizer && (
        <Card style={styles.organizerCard} flat>
          <Text variant="eyebrow" color={Colors.inkMuted}>
            You’re running this
          </Text>
          <Text variant="caption" style={styles.organizerCopy}>
            {event.visibility === 'invite'
              ? 'Only people with the link can see it. Share the address of this page to invite someone.'
              : 'Listed on The Space Fix for anyone in ' + (event.city || 'your city') + '.'}
          </Text>
        </Card>
      )}

      <View style={styles.footer} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  hero: {
    height: 200,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
    ...hardShadow(4),
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  title: {
    marginTop: Spacing.md,
  },
  factCard: {
    marginTop: Spacing.lg,
    gap: Spacing.xs,
  },
  description: {
    marginTop: Spacing.lg,
  },
  sectionLabel: {
    marginTop: Spacing.xl,
  },
  organizerCard: {
    marginTop: Spacing.xl,
    backgroundColor: Colors.brandSoft,
    gap: Spacing.xs,
  },
  organizerCopy: {
    marginTop: Spacing.xs,
  },
  footer: {
    height: Spacing.xxxl,
  },
});
