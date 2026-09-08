import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { formatAvailability } from '@/lib/availability';
import { useSpace } from '@/hooks/use-spaces';
import { createThread } from '@/lib/threads';
import { useAuth } from '@/state/auth';

/**
 * The structured ask. Collecting headcount, date, time and price as fields —
 * rather than letting people write a paragraph — is what lets a host decide
 * from the summary card, and what saves organizers from retyping the same
 * details for every space they approach.
 */
export default function RequestSpaceScreen() {
  const { spaceId } = useLocalSearchParams<{ spaceId: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: space, loading } = useSpace(spaceId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [headcount, setHeadcount] = useState('');
  const [date, setDate] = useState('');
  const [time, setTime] = useState('');
  const [ticketPrice, setTicketPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!space || !user) return;

    if (!title.trim() || !date.trim() || !headcount.trim()) {
      setError('Give the event a name, a date and a rough headcount.');
      return;
    }

    setError(null);
    setBusy(true);
    try {
      const threadId = await createThread(
        space,
        {
          title: title.trim(),
          description: description.trim(),
          headcount: headcount.trim(),
          date: date.trim(),
          time: time.trim(),
          // Omitted entirely for free events rather than stored as an empty
          // string, so the request card can just check for its presence.
          ...(ticketPrice.trim() ? { ticketPrice: ticketPrice.trim() } : {}),
        },
        { uid: user.uid, name: user.displayName?.trim() || 'An organizer' },
      );
      router.replace(`/thread/${threadId}`);
    } catch {
      setError('Couldn’t send that request. Check your connection and try again.');
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Request' }} />
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  if (!space) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text variant="heading">That space is no longer listed.</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: `Request ${space.name}` }} />
      <PageNav />

      <Text variant="display">Tell {space.owner.name} about it ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        {space.name} holds up to {space.capacity} and is usually free{' '}
        {formatAvailability(space.availability).toLowerCase()}.
      </Text>

      <Card style={styles.card}>
        <Field
          label="Event name"
          value={title}
          onChangeText={setTitle}
          placeholder="Book Club — Women in Translation"
        />
        <Field
          label="What happens"
          value={description}
          onChangeText={setDescription}
          placeholder="Monthly book club, very chill, BYO drinks."
          multiline
          style={styles.multiline}
        />
        <Field
          label="Headcount"
          value={headcount}
          onChangeText={setHeadcount}
          placeholder="~20 people"
        />
        <Field label="Date" value={date} onChangeText={setDate} placeholder="Sat March 22" />
        <Field label="Time" value={time} onChangeText={setTime} placeholder="6:30 – 9pm" />
        <Field
          label="Ticket price (optional)"
          value={ticketPrice}
          onChangeText={setTicketPrice}
          placeholder="$25/ticket — leave blank if free"
        />

        {error && (
          <Text variant="label" color={Colors.accent}>
            {error}
          </Text>
        )}

        {busy ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : (
          <Button label="✦ Send request" onPress={submit} />
        )}
      </Card>

      <View style={styles.footer}>
        <Text variant="caption">
          This opens a conversation with the host. You can keep talking there once they reply.
        </Text>
      </View>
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
  intro: {
    marginTop: Spacing.sm,
  },
  card: {
    marginTop: Spacing.xl,
    gap: Spacing.lg,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  footer: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.xxl,
  },
});
