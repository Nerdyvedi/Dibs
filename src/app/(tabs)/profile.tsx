import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, StatTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useMySpaces, useSpaces } from '@/hooks/use-spaces';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useAuth } from '@/state/auth';
import { useFavourites } from '@/state/favourites';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { favouriteIds } = useFavourites();
  const { data: profile } = useUserProfile(user?.uid);

  const { data: spaces } = useSpaces(profile?.city || PROFILE.city);
  const { data: myListings } = useMySpaces(user?.uid);

  const favourites = spaces.filter((space) => favouriteIds.includes(space.id));
  // Stats and upcoming events are still placeholder; the name comes from the
  // real signed-in account.
  const displayName = user?.displayName?.trim() || profile?.name || PROFILE.name;
  const hosts = myListings.length > 0;

  return (
    <Screen scroll contentStyle={styles.screen}>
      <View style={styles.headerRow}>
        <Text variant="display">Your profile</Text>
      </View>

      <Card style={styles.identityCard}>
        <View style={styles.identityTop}>
          <Avatar initial={displayName.charAt(0)} size={56} tint={Colors.brand} />
          <Pressable style={styles.editButton} accessibilityRole="button">
            <Text variant="label">✎ Edit profile</Text>
          </Pressable>
        </View>
        <Text variant="title" style={styles.name}>
          {displayName}
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          {PROFILE.bio}
        </Text>
        {user?.email && (
          <Text variant="caption" style={styles.email}>
            {user.email}
          </Text>
        )}

        <Text variant="eyebrow" style={styles.statsLabel}>
          Public stats
        </Text>
        <View style={styles.stats}>
          <StatTile value={PROFILE.stats.eventsOrganized} label="Events organized" />
          <StatTile value={PROFILE.stats.totalAttendees} label="Total attendees" />
          <StatTile value={favourites.length} label="Spaces saved" />
        </View>
      </Card>

      {/* The way across to the other half of the product. Same account. */}
      <Card style={styles.hostingCard}>
        <Text variant="eyebrow" color={Colors.inkMuted}>
          {hosts ? 'You host too' : 'Have a space?'}
        </Text>
        <Text variant="title" style={styles.hostingTitle}>
          {hosts
            ? `${myListings.length} space${myListings.length === 1 ? '' : 's'} listed`
            : 'List your space ✦'}
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          {hosts
            ? 'Review requests and keep your listings current.'
            : 'Cafés, galleries, studios and backyards — organizers are looking for somewhere to gather.'}
        </Text>
        <Button
          label={hosts ? '→ Switch to hosting' : 'Get started'}
          style={styles.hostingCta}
          onPress={() => router.push(hosts ? '/host' : '/host/onboarding')}
        />
      </Card>

      <SectionHeading title="Upcoming events" />
      {PROFILE.upcoming.map((event) => (
        <Card key={event.id} style={styles.listCard} flat>
          <Text variant="bodyStrong">{event.title}</Text>
          <Text variant="caption">
            {event.spaceName} · {event.date}
          </Text>
        </Card>
      ))}

      <SectionHeading title="Favourited spaces" />
      {favourites.length === 0 ? (
        <Card style={styles.listCard} flat>
          <Text variant="caption">
            Nothing saved yet — tap the heart on a space to keep it here.
          </Text>
        </Card>
      ) : (
        favourites.map((space) => (
          <Card
            key={space.id}
            style={styles.listCard}
            flat
            onPress={() => router.push(`/space/${space.id}`)}>
            <View style={styles.spaceRow}>
              <Avatar emoji={space.emoji} size={38} />
              <View style={styles.spaceText}>
                <Text variant="bodyStrong">{space.name}</Text>
                <Text variant="caption">
                  {space.neighbourhood}, {space.city}
                </Text>
              </View>
            </View>
          </Card>
        ))
      )}

      <Button label="Sign out" variant="secondary" style={styles.signOut} onPress={signOut} />
    </Screen>
  );
}

function SectionHeading({ title }: { title: string }) {
  return (
    <View style={styles.sectionHeading}>
      <Badge label="Only visible to you" tint={Colors.brand} />
      <Text variant="eyebrow">{title}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
  },
  headerRow: {
    paddingTop: Spacing.lg,
  },
  identityCard: {
    marginTop: Spacing.lg,
  },
  identityTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  editButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  name: {
    marginTop: Spacing.md,
  },
  email: {
    marginTop: Spacing.xs,
  },
  statsLabel: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  hostingCard: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.brandSoft,
    gap: Spacing.xs,
  },
  hostingTitle: {
    marginTop: Spacing.xs,
  },
  hostingCta: {
    marginTop: Spacing.lg,
  },
  sectionHeading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xl,
    marginBottom: Spacing.md,
  },
  listCard: {
    marginBottom: Spacing.md,
    gap: Spacing.xs,
  },
  spaceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  spaceText: {
    gap: 2,
  },
  signOut: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
});
