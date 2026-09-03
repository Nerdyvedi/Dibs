import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, StatTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { PROFILE, feeLabel } from '@/data/mock';
import { useMySpaces, useSpaces } from '@/hooks/use-spaces';
import { useAuth } from '@/state/auth';
import { useFavourites } from '@/state/favourites';
import type { ProfileRole } from '@/types';

export default function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { favouriteIds } = useFavourites();
  const [role, setRole] = useState<ProfileRole>('organizer');

  const { data: spaces } = useSpaces(PROFILE.city);
  const { data: myListings, loading: loadingListings } = useMySpaces(user?.uid);

  const favourites = spaces.filter((space) => favouriteIds.includes(space.id));
  // Stats and upcoming events are still placeholder; the name comes from the
  // real signed-in account.
  const displayName = user?.displayName?.trim() || PROFILE.name;

  return (
    <Screen scroll contentStyle={styles.screen}>
      <View style={styles.headerRow}>
        <Text variant="display">Your profile</Text>
      </View>

      <View style={styles.roleToggle}>
        <RoleOption
          label="Event organizer view"
          active={role === 'organizer'}
          onPress={() => setRole('organizer')}
        />
        <RoleOption
          label="Space owner view"
          active={role === 'owner'}
          onPress={() => setRole('owner')}
        />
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
          {role === 'organizer' ? (
            <>
              <StatTile value={PROFILE.stats.eventsOrganized} label="Events organized" />
              <StatTile value={PROFILE.stats.totalAttendees} label="Total attendees" />
              <StatTile value={favourites.length} label="Spaces saved" />
            </>
          ) : (
            <>
              <StatTile value={myListings.length} label="Spaces listed" />
              <StatTile value={PROFILE.stats.totalAttendees} label="Guests hosted" />
              <StatTile value={PROFILE.stats.eventsOrganized} label="Events held" />
            </>
          )}
        </View>
      </Card>

      {role === 'organizer' ? (
        <>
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
        </>
      ) : (
        <>
          <SectionHeading title="Your listings" />
          {loadingListings ? (
            <Card style={styles.listCard} flat>
              <Text variant="caption">Loading your listings…</Text>
            </Card>
          ) : myListings.length === 0 ? (
            <Card style={styles.listCard} flat>
              <Text variant="bodyStrong">No spaces listed yet</Text>
              <Text variant="caption" style={styles.ownerCopy}>
                List your space and organizers in {PROFILE.city} can start sending you requests.
              </Text>
            </Card>
          ) : (
            myListings.map((space) => (
              <Card
                key={space.id}
                style={styles.listCard}
                flat
                onPress={() => router.push(`/host/listing/${space.id}`)}>
                <View style={styles.spaceRow}>
                  <Avatar emoji={space.emoji} size={38} />
                  <View style={styles.spaceText}>
                    <Text variant="bodyStrong">{space.name}</Text>
                    <Text variant="caption">
                      {space.neighbourhood} · up to {space.capacity} · {feeLabel(space.fee)}
                    </Text>
                  </View>
                </View>
              </Card>
            ))
          )}

          <Button
            label="+ List a space"
            style={styles.addListing}
            onPress={() => router.push('/host/listing/new')}
          />
        </>
      )}

      <Button label="Sign out" variant="secondary" style={styles.signOut} onPress={signOut} />
    </Screen>
  );
}

function RoleOption({
  label,
  active,
  onPress,
}: {
  label: string;
  active: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      onPress={onPress}
      style={[styles.roleOption, active && styles.roleOptionActive]}>
      <Text variant="label" color={active ? Colors.surface : Colors.eyebrow}>
        {label}
      </Text>
    </Pressable>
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
  roleToggle: {
    flexDirection: 'row',
    marginTop: Spacing.lg,
    padding: Spacing.xs,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentSoft,
  },
  roleOption: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
  },
  roleOptionActive: {
    backgroundColor: Colors.accent,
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
  ownerCopy: {
    marginTop: Spacing.xs,
  },
  addListing: {
    marginTop: Spacing.sm,
  },
  signOut: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
});
