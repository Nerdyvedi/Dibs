import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker, toISODate } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { TimeRange, formatRange } from '@/components/ui/time-range';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { formatAvailability } from '@/lib/availability';
import { useSpace } from '@/hooks/use-spaces';
import { createThread } from '@/lib/threads';
import { useAuth } from '@/state/auth';

/**
 * The structured ask. Every field a host needs in order to decide, collected
 * as a control rather than a sentence: a calendar offering only the days the
 * space opens, a counter capped at its capacity, and times that cannot end
 * before they start. Free text is kept for the two things that are genuinely
 * prose — what the event is called and what happens at it.
 */
export default function RequestSpaceScreen() {
  const { spaceId, date: dateParam } = useLocalSearchParams<{ spaceId: string; date?: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { data: space, loading } = useSpace(spaceId);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [headcount, setHeadcount] = useState(10);
  const [date, setDate] = useState<Date | null>(() => {
    // Arriving from a date tapped on the listing's calendar.
    if (!dateParam) return null;
    const [year, month, day] = dateParam.split('-').map(Number);
    return year && month && day ? new Date(year, month - 1, day) : null;
  });
  const [start, setStart] = useState<number | null>(null);
  const [end, setEnd] = useState<number | null>(null);
  const [paid, setPaid] = useState(false);
  const [price, setPrice] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit() {
    if (!space || !user) return;

    if (!title.trim()) {
      setError('Give the event a name.');
      return;
    }
    if (!date) {
      setError('Pick a date.');
      return;
    }
    if (start === null || end === null) {
      setError('Pick a start and end time.');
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
          headcount: `${headcount} ${headcount === 1 ? 'person' : 'people'}`,
          date: date.toLocaleDateString(undefined, {
            weekday: 'short',
            month: 'long',
            day: 'numeric',
          }),
          // Stored alongside the display string so bookings can be sorted and
          // compared later without parsing prose back into a date.
          dateISO: toISODate(date),
          time: formatRange(start, end),
          ...(paid && price.trim() ? { ticketPrice: `$${price.trim()}/ticket` } : {}),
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
        <PageNav />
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

        <View style={styles.block}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            How many people
          </Text>
          <Stepper
            value={headcount}
            onChange={setHeadcount}
            min={1}
            max={space.capacity}
            hint={`This space holds ${space.capacity}.`}
          />
        </View>

        <View style={styles.block}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Which day
          </Text>
          <DatePicker
            value={date}
            onChange={setDate}
            allowedDays={space.availability.days}
            bookedDates={space.bookedDates}
          />
        </View>

        <View style={styles.block}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            What time
          </Text>
          <TimeRange
            start={start}
            end={end}
            onChange={(nextStart, nextEnd) => {
              setStart(nextStart);
              setEnd(nextEnd);
            }}
          />
        </View>

        <View style={styles.block}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Tickets
          </Text>
          <View style={styles.pills}>
            <Pill label="Free to attend" selected={!paid} onPress={() => setPaid(false)} />
            <Pill label="Ticketed" selected={paid} onPress={() => setPaid(true)} />
          </View>
          {paid && (
            <Field
              label="Price per ticket"
              value={price}
              onChangeText={setPrice}
              placeholder="25"
              keyboardType="number-pad"
              inputMode="numeric"
            />
          )}
        </View>

        {error && (
          <Text variant="label" color={Colors.eyebrow}>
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
  block: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  footer: {
    marginTop: Spacing.lg,
    marginBottom: Spacing.xxl,
  },
});
