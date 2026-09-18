import { Stack, useRouter } from 'expo-router';
import { StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';

type Question = { q: string; a: string };

/**
 * Only questions this product can actually answer.
 *
 * A help centre that invents policy is worse than a short one: someone reads
 * "you can cancel up to 48 hours before" and holds us to it. Money handling,
 * cancellations and damage are real questions with no implementation behind
 * them yet, so they are absent rather than guessed at.
 */
const FOR_ORGANIZERS: Question[] = [
  {
    q: 'Do I need an account to look around?',
    a: 'No. Browsing spaces and events is open. You only need an account to ask a venue for a date, or to list a space of your own.',
  },
  {
    q: 'How do I get a space?',
    a: 'Find one you like, then send a request with the date, the time and what you are running. The host reads it and either accepts or declines. Nothing is booked until they accept.',
  },
  {
    q: 'Who decides how many people can come?',
    a: 'The host does. Every listing carries a maximum, set by the person who owns the space and knows what fits. You can ask for fewer than that. You can never ask for more.',
  },
  {
    q: 'What does a space cost?',
    a: 'It depends on the space, and each listing says which it is: free, a share of ticket sales, or a flat fee.',
  },
  {
    q: 'When does my event become public?',
    a: 'When you decide. Once a host accepts, publishing is yours to do — the deal and the announcement are separate steps, so nothing goes out before you are ready.',
  },
  {
    q: 'Can I run something without selling tickets?',
    a: 'Yes. An event can be free, and most first events are.',
  },
];

const FOR_HOSTS: Question[] = [
  {
    q: 'What am I agreeing to?',
    a: 'One date, one time window, and a cap on how many people turn up. That is the whole agreement. You are not committing to anything recurring.',
  },
  {
    q: 'Do I have to approve every guest?',
    a: 'No, and you cannot — that would make you the door staff for someone else’s event. You see how many people are coming; the organizer handles who they are.',
  },
  {
    q: 'Can I say no?',
    a: 'Always. A request is a request. Declining costs you nothing and needs no reason.',
  },
  {
    q: 'Do I need to be a business?',
    a: 'No. A café and a living room are the same kind of listing here. If you have a room, a yard or a back wall people can gather in front of, that counts.',
  },
  {
    q: 'Can I approach organizers myself?',
    a: 'Not yet. Right now organizers come to you. Reaching out in the other direction is something we are still building.',
  },
];

export default function HelpScreen() {
  const router = useRouter();

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Help centre' }} />

      <PageNav />

      <Text variant="display">Help centre ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        How booking a space works, from both sides of it.
      </Text>

      <Section title="If you’re organising something" questions={FOR_ORGANIZERS} />
      <Section title="If you have a space" questions={FOR_HOSTS} />

      <Card style={styles.footerCard}>
        <Text variant="heading">Not answered here?</Text>
        <Text variant="body" color={Colors.inkMuted} style={styles.footerBody}>
          If it is about a particular space, message the host from its page — they know their
          room better than we do.
        </Text>
        <Button
          label="Find a space"
          variant="secondary"
          style={styles.footerCta}
          onPress={() => router.replace('/')}
        />
      </Card>
    </Screen>
  );
}

function Section({ title, questions }: { title: string; questions: Question[] }) {
  return (
    <View style={styles.section}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {title}
      </Text>
      {questions.map((item) => (
        <View key={item.q} style={styles.item}>
          <Text variant="bodyStrong">{item.q}</Text>
          <Text variant="body" color={Colors.inkMuted}>
            {item.a}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  intro: {
    marginTop: Spacing.sm,
  },
  section: {
    marginTop: Spacing.xxl,
    gap: Spacing.lg,
  },
  item: {
    gap: Spacing.xs,
  },
  footerCard: {
    marginTop: Spacing.xxl,
    gap: Spacing.xs,
  },
  footerBody: {
    marginTop: Spacing.xs,
  },
  footerCta: {
    marginTop: Spacing.md,
    alignSelf: 'flex-start',
  },
});
