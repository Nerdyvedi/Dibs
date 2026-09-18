import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { EventGallery } from '@/components/event-gallery';
import { InstagramLink } from '@/components/instagram-link';
import { ProfileEditor } from '@/components/profile-editor';

import { Avatar } from '@/components/ui/avatar';
import { pickPhotosFromLibrary, uploadAvatar } from '@/lib/photos';
import { Button } from '@/components/ui/button';
import { Card, StatTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useMySpaces, useSpaces } from '@/hooks/use-spaces';
import { useThreads } from '@/hooks/use-threads';
import { useUserProfile } from '@/hooks/use-user-profile';
import { updateUserProfile } from '@/lib/users';
import { useAuth } from '@/state/auth';
import { useFavourites } from '@/state/favourites';

/**
 * Your own profile, rendered in both halves of the app.
 *
 * A host lands on the hosting side and an organizer on browse; each needs to
 * reach their account without crossing into the other's navigation first, and
 * neither should get a different profile depending on the door they came in
 * through.
 */
export function ProfileScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();
  const { favouriteIds } = useFavourites();
  const { data: profile } = useUserProfile(user?.uid);

  const { data: spaces } = useSpaces(profile?.city || PROFILE.city);
  const { data: myListings } = useMySpaces(user?.uid);
  const { data: threads } = useThreads(user?.uid);
  const [editing, setEditing] = useState(false);
  const [uploading, setUploading] = useState(false);

  /** Replaces the portrait in place, so the change is visible immediately. */
  async function changePhoto() {
    if (!user) return;
    try {
      const picked = await pickPhotosFromLibrary(1);
      if (picked.length === 0) return;

      setUploading(true);
      const url = await uploadAvatar(user.uid, picked[0].uri);
      await updateUserProfile(user.uid, { photoUrl: url });
    } finally {
      setUploading(false);
    }
  }

  const favourites = spaces.filter((space) => favouriteIds.includes(space.id));
  const displayName = user?.displayName?.trim() || profile?.name || 'You';
  const hosts = myListings.length > 0;

  // Everything below is counted from this account's own approved requests.
  // These were invented numbers before, identical on every profile, which made
  // a brand new account look like a seasoned organizer.
  const organized = threads.filter(
    (thread) => thread.organizerId === user?.uid && thread.status === 'approved',
  );

  const attendees = organized.reduce((total, thread) => {
    const digits = thread.request?.headcount?.replace(/\D/g, '');
    return total + (digits ? Number.parseInt(digits, 10) : 0);
  }, 0);

  return (
    <Screen scroll contentStyle={styles.screen}>
      <View style={styles.headerRow}>
        <Text variant="display">Your profile</Text>
      </View>

      <Card style={styles.identityCard}>
        <View style={styles.identityTop}>
          <View style={styles.portrait}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Change your photo"
              onPress={changePhoto}
              disabled={uploading}>
              <Avatar
                photoUrl={profile?.photoUrl}
                initial={displayName.charAt(0)}
                size={92}
                tint={Colors.brand}
              />
              <View style={styles.portraitBadge}>
                <Text variant="label" color={Colors.surface}>
                  {uploading ? '…' : '✎'}
                </Text>
              </View>
            </Pressable>

            <Text variant="title" style={styles.name}>
              {displayName}
            </Text>
            {profile?.city ? <Text variant="caption">📍 {profile.city}</Text> : null}
          </View>

          {/* Beside the portrait on wide screens, beneath it on a phone. */}
          <View style={styles.facts}>
            <Fact value={organized.length} label={organized.length === 1 ? 'Event' : 'Events'} />
            <Fact value={myListings.length} label={myListings.length === 1 ? 'Space' : 'Spaces'} />
            <Fact
              value={profile?.joinedAt ? profile.joinedAt.getFullYear() : '—'}
              label="Joined"
            />
          </View>
        </View>

        <Pressable
          style={styles.editButton}
          accessibilityRole="button"
          onPress={() => setEditing(true)}>
          <Text variant="label">✎ Edit profile</Text>
        </Pressable>

        <Text variant="eyebrow" style={styles.aboutLabel}>
          About me
        </Text>
        {profile?.bio ? (
          <Text variant="body" color={Colors.inkMuted}>
            {profile.bio}
          </Text>
        ) : (
          <Pressable accessibilityRole="button" onPress={() => setEditing(true)}>
            <Text variant="body" color={Colors.inkFaint}>
              Add a line about what you host — hosts read this when you ask for their space.
            </Text>
          </Pressable>
        )}
        {profile?.instagram ? <InstagramLink handle={profile.instagram} /> : null}

        {user?.email && (
          <Text variant="caption" style={styles.email}>
            {user.email}
          </Text>
        )}

        <Text variant="eyebrow" style={styles.statsLabel}>
          Public stats
        </Text>
        <View style={styles.stats}>
          <StatTile value={organized.length} label="Events organized" />
          <StatTile value={attendees} label="Guests hosted" />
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
          onPress={() => router.push(hosts ? '/host' : '/list-your-space')}
        />
      </Card>

      <Text variant="eyebrow" style={styles.galleryLabel}>
        Photos from your events
      </Text>
      <Text variant="caption" style={styles.galleryHint}>
        Hosts see these when you ask for their space.
      </Text>
      {user && (
        <EventGallery uid={user.uid} photos={profile?.eventPhotos ?? []} editable />
      )}

      <SectionHeading title="Upcoming events" />
      {organized.length === 0 ? (
        <Card style={styles.listCard} flat>
          <Text variant="caption">
            Nothing booked yet — request a space and it shows up here once the host approves.
          </Text>
        </Card>
      ) : (
        organized.map((thread) => (
          <Card
            key={thread.id}
            style={styles.listCard}
            flat
            onPress={() => router.push(`/thread/${thread.id}`)}>
            <Text variant="bodyStrong">{thread.request?.title}</Text>
            <Text variant="caption">
              {thread.spaceName} · {thread.request?.date}
            </Text>
          </Card>
        ))
      )}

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

      <ProfileEditor
        visible={editing}
        onClose={() => setEditing(false)}
        initialName={displayName}
        initialBio={profile?.bio ?? ''}
        initialInstagram={profile?.instagram ?? ''}
        onSave={async ({ name, bio, instagram }) => {
          if (!user) return;
          await updateUserProfile(user.uid, { name, bio, instagram });
        }}
      />
    </Screen>
  );
}

/** One number and its label, in the column beside the portrait. */
function Fact({ value, label }: { value: number | string; label: string }) {
  return (
    <View style={styles.fact}>
      <Text variant="title">{value}</Text>
      <Text variant="caption">{label}</Text>
    </View>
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
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.xl,
  },
  portrait: {
    alignItems: 'flex-start',
    gap: Spacing.xs,
  },
  portraitBadge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    width: 28,
    height: 28,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.accent,
  },
  facts: {
    gap: Spacing.md,
    minWidth: 110,
  },
  fact: {
    gap: 0,
  },
  aboutLabel: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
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
  galleryLabel: {
    marginTop: Spacing.xl,
  },
  galleryHint: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.md,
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
