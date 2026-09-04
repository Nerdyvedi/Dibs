import { useRouter } from 'expo-router';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { ThreadRow } from '@/components/thread-row';
import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, StatTile } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { feeLabel } from '@/data/mock';
import { useMySpaces } from '@/hooks/use-spaces';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

export default function HostDashboardScreen() {
  const router = useRouter();
  const { user, signOut } = useAuth();

  const { data: listings, loading: loadingListings } = useMySpaces(user?.uid);
  const { data: threads } = useThreads(user?.uid);

  const asHost = threads.filter((thread) => thread.ownerId === user?.uid);
  const waiting = asHost.filter(
    (thread) => thread.status === 'new' || thread.status === 'pending',
  );
  const confirmed = asHost.filter((thread) => thread.status === 'approved');

  const guests = confirmed.reduce((total, thread) => {
    const digits = thread.request?.headcount?.replace(/\D/g, '');
    return total + (digits ? Number.parseInt(digits, 10) : 0);
  }, 0);

  if (loadingListings) {
    return (
      <Screen contentStyle={styles.centered}>
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  // Nobody should land on an empty dashboard wondering what to do first.
  if (listings.length === 0) {
    return (
      <Screen scroll contentStyle={styles.screen}>
        <HostHeader onSwitch={() => router.replace('/')} />
        <Card style={styles.emptyCard}>
          <Text variant="title">List your first space ✦</Text>
          <Text variant="body" color={Colors.inkMuted} style={styles.emptyCopy}>
            Organizers in Philadelphia are looking for somewhere to hold book clubs, craft nights
            and plant swaps. Takes about two minutes.
          </Text>
          <Button
            label="Get started"
            style={styles.emptyCta}
            onPress={() => router.push('/host/onboarding')}
          />
        </Card>
        <AccountFooter email={user?.email} onSignOut={signOut} />
      </Screen>
    );
  }

  return (
    <Screen scroll contentStyle={styles.screen}>
      <HostHeader onSwitch={() => router.replace('/')} />

      <View style={styles.stats}>
        <StatTile value={listings.length} label={listings.length === 1 ? 'Space' : 'Spaces'} />
        <StatTile value={waiting.length} label="Awaiting you" />
        <StatTile value={guests} label="Guests booked" />
      </View>

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Waiting on your decision
      </Text>
      {waiting.length === 0 ? (
        <Card style={styles.card} flat>
          <Text variant="caption">Nothing to decide right now.</Text>
        </Card>
      ) : (
        <View style={styles.rows}>
          {waiting.map((thread) => (
            <ThreadRow
              key={thread.id}
              thread={thread}
              uid={user?.uid ?? ''}
              onPress={() => router.push(`/thread/${thread.id}`)}
            />
          ))}
        </View>
      )}

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Coming up
      </Text>
      {confirmed.length === 0 ? (
        <Card style={styles.card} flat>
          <Text variant="caption">Nothing booked yet.</Text>
        </Card>
      ) : (
        confirmed.map((thread) => (
          <Card
            key={thread.id}
            style={styles.card}
            flat
            onPress={() => router.push(`/thread/${thread.id}`)}>
            <Text variant="bodyStrong">{thread.request?.title}</Text>
            <Text variant="caption">
              {thread.spaceName} · {thread.request?.date} · {thread.request?.headcount}
            </Text>
          </Card>
        ))
      )}

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Your spaces
      </Text>
      {listings.map((space) => (
        <Card
          key={space.id}
          style={styles.card}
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
      ))}

      <Button
        label="+ List another space"
        variant="secondary"
        style={styles.addListing}
        onPress={() => router.push('/host/onboarding')}
      />

      <AccountFooter email={user?.email} onSignOut={signOut} />
    </Screen>
  );
}

/** Who you are signed in as, and the way out. */
function AccountFooter({ email, onSignOut }: { email?: string | null; onSignOut: () => void }) {
  return (
    <View style={styles.account}>
      {email && (
        <Text variant="caption" style={styles.accountEmail}>
          Signed in as {email}
        </Text>
      )}
      <Button label="Sign out" variant="secondary" onPress={onSignOut} />
    </View>
  );
}

export function HostHeader({ onSwitch }: { onSwitch: () => void }) {
  return (
    <View style={styles.header}>
      <View style={styles.headerText}>
        <Text variant="display">Hosting ✦</Text>
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={onSwitch}
        style={({ pressed }) => [styles.switchButton, pressed && styles.pressed]}>
        <Text variant="label">↩ Switch to browsing</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
    flexWrap: 'wrap',
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  headerText: {
    flexShrink: 1,
  },
  switchButton: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pressed: {
    opacity: 0.75,
  },
  stats: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  sectionLabel: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.sm,
  },
  rows: {
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  card: {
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
  emptyCard: {
    marginTop: Spacing.lg,
  },
  emptyCopy: {
    marginTop: Spacing.sm,
  },
  emptyCta: {
    marginTop: Spacing.lg,
  },
  addListing: {
    marginTop: Spacing.sm,
  },
  account: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxxl,
    gap: Spacing.sm,
  },
  accountEmail: {
    textAlign: 'center',
  },
});
