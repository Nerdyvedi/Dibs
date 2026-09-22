import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { SpaceCard } from '@/components/space-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { OptionCard } from '@/components/ui/option-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxContentWidth, Radii, Spacing } from '@/constants/theme';
import {
  EVENT_KIND_BLURBS,
  EVENT_KIND_EMOJI,
  EVENT_KIND_LABELS,
  PROFILE,
} from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useSpaces } from '@/hooks/use-spaces';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  matchesAvailability,
} from '@/lib/availability';
import { useFavourites } from '@/state/favourites';
import type { EventKind, TimeSlot, Weekday } from '@/types';

const KINDS: EventKind[] = ['party', 'meeting', 'workshop', 'other'];
const STEPS = ['What', 'When', 'Matches'] as const;
const DEFAULT_HEADCOUNT = 20;
const HEADCOUNT_STEP = 5;

/**
 * Planning flow: what are you organizing, when, and which places fit.
 *
 * This is the front door now, replacing a Where / When / What search bar. The
 * bar asked someone to describe a room; this asks what they are throwing,
 * which is what they actually know — and the answer narrows the room, the day
 * and the headcount together.
 *
 * Nothing is saved yet. It filters what already exists and hands back matches,
 * which is the useful half and needs no schema. Publishing an event that has
 * no venue — "looking for a host" — is the next step and is where this starts
 * writing.
 */
export default function PlanScreen() {
  const router = useRouter();
  const columns = useGridColumns();
  const { isFavourite, toggleFavourite } = useFavourites();

  // Arriving from the home page means the first question is already answered.
  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const initialKind = KINDS.includes(kindParam as EventKind) ? (kindParam as EventKind) : null;

  const [kind, setKind] = useState<EventKind | null>(initialKind);
  const [step, setStep] = useState(initialKind ? 1 : 0);
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [headcount, setHeadcount] = useState(DEFAULT_HEADCOUNT);

  const { data: allSpaces, loading } = useSpaces(PROFILE.city);

  /**
   * Matches, in the order of how well they fit rather than how they were
   * seeded. A place that cannot hold the headcount is excluded outright: a
   * host's capacity is a ceiling, not a suggestion, so showing it would be
   * offering something nobody can accept.
   */
  const matches = useMemo(
    () =>
      allSpaces
        .filter((space) => space.capacity >= headcount)
        .filter((space) => matchesAvailability(space.availability, days, slots)),
    [allSpaces, days, slots, headcount],
  );

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  return (
    <Screen>
      <Stack.Screen options={{ title: 'Plan your event' }} />

      <FlatList
        data={step === 2 ? matches : []}
        keyExtractor={(space) => space.id}
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <PageNav />

            <View style={styles.progress}>
              {STEPS.map((label, index) => (
                <View
                  key={label}
                  style={[styles.segment, index <= step && styles.segmentDone]}
                />
              ))}
            </View>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Step {step + 1} of {STEPS.length} · {STEPS[step]}
            </Text>

            {step === 0 && (
              <View style={styles.step}>
                <Text variant="display" style={styles.stepTitle}>
                  What are you organizing?
                </Text>
                <Text variant="body" color={Colors.inkMuted}>
                  It decides what kind of room is worth showing you.
                </Text>
                <View style={styles.options}>
                  {KINDS.map((value) => (
                    <OptionCard
                      key={value}
                      title={EVENT_KIND_LABELS[value]}
                      blurb={EVENT_KIND_BLURBS[value]}
                      glyph={EVENT_KIND_EMOJI[value]}
                      selected={kind === value}
                      onPress={() => {
                        setKind(value);
                        setStep(1);
                      }}
                    />
                  ))}
                </View>
              </View>
            )}

            {step === 1 && (
              <View style={styles.step}>
                <Text variant="display" style={styles.stepTitle}>
                  When, and how many?
                </Text>
                <Text variant="body" color={Colors.inkMuted}>
                  Rough is fine. You can ask a host about a specific date once you have
                  found somewhere.
                </Text>

                <Card style={styles.card}>
                  <Text variant="eyebrow" color={Colors.inkFaint}>
                    Days that could work
                  </Text>
                  <View style={styles.pills}>
                    {WEEKDAYS.map((day) => (
                      <Pill
                        key={day}
                        label={WEEKDAY_LABELS[day]}
                        selected={days.includes(day)}
                        onPress={() => setDays((current) => toggle(current, day))}
                      />
                    ))}
                  </View>

                  <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
                    Time of day
                  </Text>
                  <View style={styles.pills}>
                    {TIME_SLOTS.map((slot) => (
                      <Pill
                        key={slot}
                        label={TIME_SLOT_LABELS[slot]}
                        selected={slots.includes(slot)}
                        onPress={() => setSlots((current) => toggle(current, slot))}
                      />
                    ))}
                  </View>

                  <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
                    Roughly how many people
                  </Text>
                  <Stepper
                    value={headcount}
                    onChange={setHeadcount}
                    min={HEADCOUNT_STEP}
                    max={400}
                    step={HEADCOUNT_STEP}
                    hint="Places too small for this are left out."
                    maxHint="That is more than anywhere here holds."
                  />
                </Card>

                <View style={styles.actions}>
                  <Button
                    label="Back"
                    variant="secondary"
                    style={styles.action}
                    onPress={() => setStep(0)}
                  />
                  <Button
                    label={`See ${matches.length} match${matches.length === 1 ? '' : 'es'}`}
                    style={styles.action}
                    onPress={() => setStep(2)}
                  />
                </View>
              </View>
            )}

            {step === 2 && (
              <View style={styles.step}>
                <Text variant="display" style={styles.stepTitle}>
                  Your matches ✦
                </Text>
                <Text variant="body" color={Colors.inkMuted}>
                  {kind ? `${EVENT_KIND_LABELS[kind]} for ${headcount}` : `Room for ${headcount}`}
                  {days.length > 0 ? ` · ${days.map((d) => WEEKDAY_LABELS[d]).join(', ')}` : ''}
                </Text>

                <Pressable
                  accessibilityRole="button"
                  onPress={() => setStep(1)}
                  hitSlop={8}
                  style={styles.change}>
                  <Text variant="label" color={Colors.eyebrow}>
                    ← Change what you're looking for
                  </Text>
                </Pressable>
              </View>
            )}
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            <SpaceCard
              space={item}
              favourited={isFavourite(item.id)}
              onPress={() => router.push(`/space/${item.id}`)}
              onToggleFavourite={() => toggleFavourite(item.id)}
            />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          step === 2 ? (
            <View style={styles.empty}>
              {loading ? (
                <ActivityIndicator color={Colors.ink} />
              ) : (
                <Text variant="body" color={Colors.inkMuted}>
                  Nothing in {PROFILE.city} fits that yet. Try fewer days, or a smaller
                  number — and if nothing works, that is worth us knowing.
                </Text>
              )}
            </View>
          ) : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  header: { paddingTop: Spacing.lg },
  progress: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  segment: {
    flex: 1,
    height: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  segmentDone: { backgroundColor: Colors.brand },
  step: { marginTop: Spacing.md, paddingBottom: Spacing.lg },
  stepTitle: { marginBottom: Spacing.xs },
  options: { marginTop: Spacing.lg, gap: Spacing.md },
  card: { marginTop: Spacing.lg, gap: Spacing.sm },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gap: { marginTop: Spacing.md },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
  action: { flex: 1 },
  change: { alignSelf: 'flex-start', paddingTop: Spacing.md },
  separator: { height: Spacing.lg },
  row: { gap: Spacing.lg },
  gridItem: { flex: 1 },
  empty: { paddingVertical: Spacing.xxl, alignItems: 'center' },
});
