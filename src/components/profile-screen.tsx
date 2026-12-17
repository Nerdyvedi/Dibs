import { useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { EventGallery } from '@/components/event-gallery';
import { EventProgress } from '@/components/event-progress';
import { PostedBanner } from '@/components/posted-banner';
import { InstagramLink } from '@/components/instagram-link';
import { ProfileEditor } from '@/components/profile-editor';

import { Avatar } from '@/components/ui/avatar';
import { pickPhotosFromLibrary, uploadAvatar } from '@/lib/photos';
import { Card, StatTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { EVENT_STATUS_LABELS, EVENT_STATUS_TINTS, PROFILE, VENDOR_LABELS } from '@/data/mock';
import { useMySpaces, useSpaces } from '@/hooks/use-spaces';
import { useOrganizerEvents } from '@/hooks/use-events';
import { useThreads } from '@/hooks/use-threads';
import { useUserProfile } from '@/hooks/use-user-profile';
import { updateUserProfile } from '@/lib/users';
import { useAuth } from '@/state/auth';
import { eventStatus } from '@/types';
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
  // Set by the planning flow on the way here, so the confirmation belongs to
  // that arrival and not to the profile itself.
  const { posted } = useLocalSearchParams<{ posted?: string }>();
  const { user, signOut } = useAuth();
  const { favouriteIds } = useFavourites();
  const { data: profile } = useUserProfile(user?.uid);

  const { data: spaces } = useSpaces(profile?.city || PROFILE.city);
  const { data: myListings } = useMySpaces(user?.uid);
  const { data: threads } = useThreads(user?.uid);
  const { data: myEvents } = useOrganizerEvents(user?.uid);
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
      {posted ? <PostedBanner /> : null}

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

        <Text variant="eyebrow" style={styles.statsLabel}>
          Public stats
        </Text>
        <View style={styles.stats}>
          <StatTile value={organized.length} label="Events organized" />
          <StatTile value={attendees} label="Guests hosted" />
          <StatTile value={favourites.length} label="Spaces saved" />
        </View>
      </Card>

      {/*
        The card that used to sit here pitched listing a space, which the
        header already does above it — and for someone who already hosts it
        offered the only way across to the hosting side, halfway down a page
        about themselves. Both jobs belong to the header: the promoted action
        becomes "Switch to hosting" once you have a listing.
      */}

      <Text variant="eyebrow" style={styles.galleryLabel}>
        Photos from your events
      </Text>
      <Text variant="caption" style={styles.galleryHint}>
        Hosts see these when you ask for their space.
      </Text>
      {user && (
        <EventGallery uid={user.uid} photos={profile?.eventPhotos ?? []} editable />
      )}

      {/*
        Posted events, with what each one is still missing. An event with no
        venue is not a draft — it is out in public asking for a host, and the
        badge is the difference between "waiting on me" and "waiting on
        someone else".
      */}
      <SectionHeading title="Your events" />
      {myEvents.length === 0 ? (
        <Card style={styles.listCard} flat>
          <Text variant="caption">
            Nothing posted yet. Plan an event and post it, and it shows up here while it looks
            for a host.
          </Text>
        </Card>
      ) : (
        myEvents.map((event) => {
          const status = eventStatus(event);
          return (
            <Card
              key={event.id}
              style={styles.listCard}
              flat
              onPress={() => router.push(`/event/${event.id}`)}>
              <View style={styles.eventRow}>
                <Text variant="bodyStrong" style={styles.eventTitle}>
                  {event.title}
                </Text>
                <Badge label={EVENT_STATUS_LABELS[status]} tint={EVENT_STATUS_TINTS[status]} />
              </View>
              <Text variant="caption">
                {event.date}
                {event.venueName ? ` · ${event.venueName}` : ''}
                {!event.venueName && event.nearLabel ? ` · near ${event.nearLabel}` : ''}
                {` · up to ${event.capacity}`}
              </Text>
              {(event.wantedVendors?.length ?? 0) > 0 && (
                <Text variant="caption">
                  Wants: {event.wantedVendors!.map((v) => VENDOR_LABELS[v]).join(', ')}
                </Text>
              )}

              {/*
                Only while it is still being arranged. Once a venue is fixed
                the tracker has said what it has to say, and a finished
                checklist on every past event is clutter.
              */}
              {status !== 'confirmed' && (
                <View style={styles.progress}>
                  <EventProgress event={event} />
                </View>
              )}
            </Card>
          );
        })
      )}

      <SectionHeading title="Booked through a host" />
      {organized.length === 0 ? (
        <Card style={styles.listCard} flat>
          <Text variant="caption">
            Nothing agreed yet — ask a space for a date and it shows up here once the host
            approves.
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

      {/*
        Signing out lives here, at the end of "My account", now that the
        organiser header is just Explore and Profile. Last and apart from the
        rest, because it is the one action on the page Back cannot undo.
      */}
      <Pressable
        accessibilityRole="button"
        onPress={() => signOut()}
        style={({ pressed }) => [styles.editButton, styles.signOut, pressed && { opacity: 0.7 }]}>
        <Text variant="label">Sign out</Text>
      </Pressable>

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
  signOut: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xxl,
    minHeight: 44,
    justifyContent: 'center',
  },
  name: {
    marginTop: Spacing.md,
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
  eventRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  eventTitle: {
    flexShrink: 1,
  },
  progress: {
    marginTop: Spacing.md,
  },
});
