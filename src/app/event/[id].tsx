import { Image } from 'expo-image';
import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { OrganiserAvatar } from '@/components/organiser/organiser-avatar';
import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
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
import { useUserProfile } from '@/hooks/use-user-profile';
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
  // The organiser's own photo and current name. Profiles are readable only
  // when signed in; signed out, the name stored on the event stands in.
  const { data: organizer } = useUserProfile(user ? event?.organizerId : undefined);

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
  const organizerName = organizer?.name.trim() || event.organizerName || 'the organiser';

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
        accessibilityRole="link"
        accessibilityLabel={`View ${organizerName}'s profile`}
        onPress={() => router.push(`/organisers/${event.organizerId}`)}
        hitSlop={6}
        style={styles.organizer}>
        <OrganiserAvatar name={organizerName} photoUrl={organizer?.photoUrl} size={32} />
        <Text variant="body" color={Colors.eyebrow}>
          by {organizerName} →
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
              : 'Listed on Dibs for anyone in ' + (event.city || 'your city') + '.'}
          </Text>
        </Card>
      )}

      {/*
        An event link is the only thing that reaches people who have never
        heard of this. Under a venue-first product its job is not to convert
        twenty readers into attendees — it is to convert one of them into an
        organizer, who then needs a space.
      */}
      {!isOrganizer && (
        <Card style={styles.recruitCard}>
          <Text variant="eyebrow" color={Colors.inkMuted}>
            Running something yourself?
          </Text>
          <Text variant="title" style={styles.recruitTitle}>
            Find a space ✦
          </Text>
          <Text variant="body" color={Colors.inkMuted}>
            Cafés, galleries, studios and backyards that lend their room to things like this.
          </Text>
          <Button label="Find a space" style={styles.recruitCta} onPress={() => router.push('/')} />
        </Card>
      )}

      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/events')}
        hitSlop={8}
        style={styles.eventsLink}>
        <Text variant="label" color={Colors.eyebrow}>
          See what else is on →
        </Text>
      </Pressable>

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
  organizer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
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
  recruitCard: {
    marginTop: Spacing.xxl,
    backgroundColor: Colors.brandSoft,
    gap: Spacing.xs,
  },
  recruitTitle: {
    marginTop: Spacing.xs,
  },
  recruitCta: {
    marginTop: Spacing.lg,
  },
  eventsLink: {
    alignSelf: 'center',
    marginTop: Spacing.lg,
    padding: Spacing.sm,
  },
  footer: {
    height: Spacing.xxxl,
  },
});
