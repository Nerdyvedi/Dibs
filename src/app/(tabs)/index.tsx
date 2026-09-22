import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, View } from 'react-native';

import { EventStarter } from '@/components/event-starter';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useSpaces } from '@/hooks/use-spaces';

/**
 * The front door, and it does one thing: start planning an event.
 *
 * It used to be the venue grid with a search bar on top, which made the first
 * decision "which of these nine rooms" — a question nobody arrives with. The
 * grid moved to its own tab, where it is browsing rather than a demand for a
 * choice. What is left here is the question people do arrive with, and the
 * two other directions they might want: offer a space, or see what is on.
 */
export default function HomeScreen() {
  const router = useRouter();

  // Only for the line under the starter. Proof there is something behind the
  // question, which a page with no listings on it otherwise has to be taken
  // on faith.
  const { data: spaces, loading } = useSpaces(PROFILE.city);

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Text variant="display">Got an event? We’ve got you covered. ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        Tell us what you’re planning and we’ll show you the places in {PROFILE.city} that fit —
        the day, the size, the kind of room.
      </Text>

      <View style={styles.starter}>
        <EventStarter />
      </View>

      {!loading && spaces.length > 0 && (
        <Pressable
          accessibilityRole="button"
          onPress={() => router.push('/spaces')}
          hitSlop={8}
          style={styles.browse}>
          <Text variant="label" color={Colors.eyebrow}>
            {spaces.length} place{spaces.length === 1 ? '' : 's'} listed in {PROFILE.city} — browse
            them all →
          </Text>
        </Pressable>
      )}

      {/*
        The other side of the marketplace. Venue supply on a campus is not only
        cafés — a student with a big living room or a house with a yard is the
        same kind of supply, and they are in this audience. "Offer your space"
        rather than "become a host" because you do not need to be a business,
        which is the assumption that stops them.
      */}
      <Card style={styles.offerCard} onPress={() => router.push('/list-your-space')}>
        <Text variant="eyebrow" color={Colors.inkMuted}>
          Got somewhere?
        </Text>
        <Text variant="title" style={styles.offerTitle}>
          Offer your space ✦
        </Text>
        <Text variant="body" color={Colors.inkMuted}>
          A café, a gallery, a backyard, your living room — organizers are looking for somewhere
          to gather.
        </Text>
      </Card>

      {/* Quiet, deliberately: events are the output here, not the product. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/events')}
        hitSlop={8}
        style={styles.eventsLink}>
        <Text variant="label" color={Colors.eyebrow}>
          See what’s on →
        </Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.xl,
  },
  intro: {
    marginTop: Spacing.sm,
  },
  starter: {
    marginTop: Spacing.xl,
  },
  browse: {
    alignSelf: 'flex-start',
    paddingTop: Spacing.lg,
  },
  offerCard: {
    marginTop: Spacing.xxl,
    backgroundColor: Colors.brandSoft,
    gap: Spacing.xs,
  },
  offerTitle: {
    marginTop: Spacing.xs,
  },
  eventsLink: {
    alignSelf: 'center',
    marginTop: Spacing.xl,
    padding: Spacing.sm,
  },
});
