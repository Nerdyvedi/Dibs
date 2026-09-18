import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { EventGallery } from '@/components/event-gallery';
import { InstagramLink } from '@/components/instagram-link';
import { Avatar } from '@/components/ui/avatar';
import { Card, StatTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing, StatusTints } from '@/constants/theme';
import { useThreads } from '@/hooks/use-threads';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useAuth } from '@/state/auth';
import { STATUS_LABELS } from '@/components/thread-row';

/**
 * Someone else's profile, as seen when deciding whether to host them.
 *
 * The numbers here are deliberately limited to what the viewer can verify.
 * A host can read this person's user document, but not their conversations
 * with other hosts — so a global "events organized" count would have to be a
 * denormalized counter that the client itself writes, which is exactly the
 * kind of figure someone would inflate before asking for a free venue.
 *
 * What is shown instead is the history between these two accounts, which both
 * sides can see and neither can fake.
 */
export default function PublicProfileScreen() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const { data: profile, loading } = useUserProfile(uid);
  const { data: threads } = useThreads(user?.uid);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Profile' }} />
        <Text variant="heading">This account no longer exists.</Text>
      </Screen>
    );
  }

  const shared = threads.filter(
    (thread) => thread.organizerId === uid || thread.ownerId === uid,
  );
  const approved = shared.filter((thread) => thread.status === 'approved');
  const name = profile.name || 'Someone';

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: name }} />
      <PageNav />

      <Card>
        <Avatar photoUrl={profile.photoUrl} initial={name.charAt(0)} size={92} tint={Colors.brand} />
        <Text variant="title" style={styles.name}>
          {name}
        </Text>
        {profile.city ? <Text variant="caption">📍 {profile.city}</Text> : null}

        {profile.bio ? (
          <Text variant="body" color={Colors.inkMuted} style={styles.bio}>
            {profile.bio}
          </Text>
        ) : (
          <Text variant="body" color={Colors.inkFaint} style={styles.bio}>
            No bio yet.
          </Text>
        )}

        {profile.instagram ? <InstagramLink handle={profile.instagram} /> : null}

        {profile.joinedAt && (
          <Text variant="caption" style={styles.joined}>
            Joined{' '}
            {profile.joinedAt.toLocaleDateString(undefined, {
              month: 'long',
              year: 'numeric',
            })}
          </Text>
        )}
      </Card>

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Photos from their events
      </Text>
      <EventGallery uid={profile.uid} photos={profile.eventPhotos} />

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Between you two
      </Text>
      <View style={styles.stats}>
        <StatTile value={shared.length} label={shared.length === 1 ? 'Request' : 'Requests'} />
        <StatTile value={approved.length} label="Went ahead" />
      </View>

      {shared.length > 0 && (
        <>
          <Text variant="eyebrow" style={styles.sectionLabel}>
            History
          </Text>
          {shared.map((thread) => (
            <Card
              key={thread.id}
              style={styles.listCard}
              flat
              onPress={() => router.push(`/thread/${thread.id}`)}>
              <View style={styles.historyRow}>
                <View style={styles.historyText}>
                  <Text variant="bodyStrong">{thread.request?.title ?? 'Conversation'}</Text>
                  <Text variant="caption">
                    {thread.spaceName}
                    {thread.request?.date ? ` · ${thread.request.date}` : ''}
                  </Text>
                </View>
                <Badge label={STATUS_LABELS[thread.status]} tint={StatusTints[thread.status]} />
              </View>
            </Card>
          ))}
        </>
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
  name: {
    marginTop: Spacing.md,
  },
  bio: {
    marginTop: Spacing.md,
  },
  joined: {
    marginTop: Spacing.md,
  },
  sectionLabel: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  stats: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  listCard: {
    marginBottom: Spacing.md,
  },
  historyRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  historyText: {
    flexShrink: 1,
    gap: 2,
  },
  footer: {
    height: Spacing.xxxl,
  },
});
