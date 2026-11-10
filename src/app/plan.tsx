import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, View } from 'react-native';

import { AddressAutocomplete } from '@/components/address-autocomplete';
import { PageNav } from '@/components/page-nav';
import { PinMap } from '@/components/pin-map';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker, toISODate } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { OptionCard } from '@/components/ui/option-card';
import { Badge, Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Stepper } from '@/components/ui/stepper';
import { readPlanParams, type PlanParams } from '@/lib/plan-params';
import { readPlanText } from '@/lib/space-search';
import { formatDuration, formatTime, formatWindow, START_TIMES } from '@/lib/time';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import {
  CATEGORIES,
  CATEGORY_EMOJI,
  CATEGORY_LABELS,
  EVENT_KIND_BLURBS,
  EVENT_KIND_EMOJI,
  EVENT_KIND_LABELS,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_TINTS,
  PROFILE,
  VENDOR_EMOJI,
  VENDOR_LABELS,
} from '@/data/mock';
import { createEvent } from '@/lib/events';
import { useAuth } from '@/state/auth';
import {
  eventStatus,
  type EventKind,
  type LatLng,
  type SpaceCategory,
  type VendorKind,
} from '@/types';

const KINDS: EventKind[] = ['party', 'meeting', 'workshop', 'other'];
const VENDORS: VendorKind[] = ['catering', 'photography', 'music', 'av', 'furniture', 'other'];
const STEPS = ['What', 'Venue', 'Where', 'When', 'Help', 'Post'] as const;

const DEFAULT_HEADCOUNT = 20;
const MAX_HEADCOUNT = 400;
/** Long enough for most things, short enough that nobody over-books a room. */
const DEFAULT_DURATION_HOURS = 3;
const DURATIONS = [1, 1.5, 2, 3, 4, 6];
const HEADCOUNT_STEP = 5;

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'long',
    day: 'numeric',
  });
}

/**
 * Planning an event, end to end: what it is, roughly where, exactly when, what
 * help it needs, which places fit — and then posting it.
 *
 * Posting is the part that changes the product. Until now an event could only
 * exist after a host had said yes, which meant the only way in was for an
 * organizer to go looking. An event posted without a venue is a request in
 * public: it gives a host something to answer, and it gives us the one thing
 * no amount of guessing provides — what people are actually trying to run, and
 * what they cannot find.
 */
export default function PlanScreen() {
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();

  const params = useLocalSearchParams<PlanParams & { q?: string }>();
  // The homepage planner card's answers, checked on the way in.
  const prefill = readPlanParams(params);
  // Free text typed on the homepage. It becomes the event's description,
  // and fills in the kind and headcount when it plainly says them.
  const typed = (typeof params.q === 'string' ? params.q.trim() : '') || (prefill.notes ?? '');
  const fromText = readPlanText(typed);
  const initialKind = prefill.kind ?? fromText.kind ?? null;

  const [kind, setKind] = useState<EventKind | null>(initialKind);
  const [step, setStep] = useState(initialKind ? 1 : 0);

  const [categories, setCategories] = useState<SpaceCategory[]>([]);

  const [nearLabel, setNearLabel] = useState(prefill.near ?? '');
  const [nearPin, setNearPin] = useState<LatLng | null>(prefill.pin ?? null);

  const [date, setDate] = useState<Date | null>(prefill.date ?? null);
  const [startMinutes, setStartMinutes] = useState<number | null>(prefill.startMinutes ?? null);
  const [durationHours, setDurationHours] = useState(DEFAULT_DURATION_HOURS);
  const [headcount, setHeadcount] = useState(
    Math.min(prefill.headcount ?? fromText.headcount ?? DEFAULT_HEADCOUNT, MAX_HEADCOUNT),
  );

  const [wantedVendors, setWantedVendors] = useState<VendorKind[]>([]);

  const [title, setTitle] = useState(prefill.title ?? '');
  const [description, setDescription] = useState(typed);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const status = eventStatus({ wantedVendors });

  function toggleCategory(value: SpaceCategory) {
    setCategories((current) =>
      current.includes(value) ? current.filter((c) => c !== value) : [...current, value],
    );
  }

  function toggleVendor(value: VendorKind) {
    setWantedVendors((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
  }

  function blockingIssue(): string | null {
    if (step === 0 && !kind) return 'Pick what you’re organizing.';
    if (step === 3 && !date) return 'Pick the date.';
    if (step === 5 && !title.trim()) return 'Give your event a name.';
    return null;
  }

  function next() {
    const issue = blockingIssue();
    if (issue) {
      setError(issue);
      return;
    }
    setError(null);
    setStep((current) => Math.min(current + 1, STEPS.length - 1));
  }

  /**
   * Posts the event with no venue attached — a request in public.
   *
   * Signing in happens here rather than by sending them to /sign-in, because
   * Google's is a popup: the page never unloads, so six steps of answers
   * survive it. Routing away and back would have dropped the lot and asked
   * them to fill it in twice.
   */
  async function post() {
    if (!date) return;

    setPosting(true);
    setError(null);
    try {
      const account = user ?? (await signInWithGoogle());

      await createEvent({
        title: title.trim(),
        description: description.trim(),
        organizerId: account.uid,
        organizerName: account.displayName?.trim() || 'Someone',
        // No venueId: that absence is what "looking for a host" means.
        neighbourhood: '',
        city: PROFILE.city,
        date: formatDate(date),
        dateISO: toISODate(date),
        time:
          startMinutes != null
            ? formatWindow(startMinutes, durationHours)
            : 'Time to be agreed',
        ...(startMinutes != null ? { startMinutes, durationHours } : {}),
        ...(kind ? { kind } : {}),
        ...(nearLabel.trim() ? { nearLabel: nearLabel.trim() } : {}),
        ...(nearPin ? { nearLat: nearPin.lat, nearLng: nearPin.lng } : {}),
        ...(categories.length > 0 ? { wantedCategories: categories } : {}),
        ...(wantedVendors.length > 0 ? { wantedVendors } : {}),
        capacity: headcount,
        visibility: 'public',
      });

      // To their profile rather than the event page. Posting is not the end of
      // anything — the event is now waiting on a host, and the profile is
      // where that waiting is visible with its status on it. The event page
      // would have shown them what a stranger sees, which answers a question
      // they did not ask.
      router.replace('/profile?posted=1');
    } catch (postError) {
      // Sign-in failures already carry a readable message of their own.
      setError(
        postError instanceof Error && postError.message
          ? postError.message
          : 'Couldn’t post that. Check your connection and try again.',
      );
      setPosting(false);
    }
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Plan your event' }} />

      <PageNav />

      <View style={styles.progress}>
        {STEPS.map((label, index) => (
          <View key={label} style={[styles.segment, index <= step && styles.segmentDone]} />
        ))}
      </View>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </Text>

      {step === 0 && (
        <Step title="What are you organizing?" blurb="It decides what kind of room suits it.">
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
        </Step>
      )}

      {step === 1 && (
        <Step
          title="What kind of place?"
          blurb="Pick any that would suit. Leave it empty and we will show you everything.">
          <View style={styles.pills}>
            {CATEGORIES.map((value) => (
              <Pill
                key={value}
                label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                selected={categories.includes(value)}
                onPress={() => toggleCategory(value)}
              />
            ))}
          </View>
          <Text variant="caption" style={styles.gap}>
            It also tells a host whether your event is for their room, which is most of whether
            they answer.
          </Text>
        </Step>
      )}

      {step === 2 && (
        <Step
          title="Where should it be near?"
          blurb="A corner, a campus building, your own address — anything to measure from. We show the closest places first.">
          <Card style={styles.card}>
            <AddressAutocomplete
              value={nearLabel}
              onChangeText={setNearLabel}
              onResolved={(resolved) => {
                if (resolved.pin) setNearPin(resolved.pin);
              }}
            />
            <View style={styles.mapFrame}>
              <PinMap value={nearPin} onChange={setNearPin} height={200} />
            </View>
            <Text variant="caption">
              Optional. Skip it and we will just rank by what fits.
            </Text>
          </Card>
        </Step>
      )}

      {step === 3 && (
        <Step title="When, and how many?" blurb="The date is the thing a host has to say yes to.">
          <Card style={styles.card}>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Date
            </Text>
            <DatePicker value={date} onChange={setDate} />

            <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
              Starts at
            </Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.timeRow}>
              {START_TIMES.map((minutes) => (
                <Pill
                  key={minutes}
                  label={formatTime(minutes)}
                  selected={startMinutes === minutes}
                  onPress={() => setStartMinutes(minutes)}
                />
              ))}
            </ScrollView>

            <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
              Expected to run for
            </Text>
            <View style={styles.pills}>
              {DURATIONS.map((hours) => (
                <Pill
                  key={hours}
                  label={formatDuration(hours)}
                  selected={durationHours === hours}
                  onPress={() => setDurationHours(hours)}
                />
              ))}
            </View>
            {startMinutes != null && (
              <Text variant="caption">
                {formatWindow(startMinutes, durationHours)} — the window a host says yes to.
              </Text>
            )}

            <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
              Roughly how many people
            </Text>
            <Stepper
              value={headcount}
              onChange={setHeadcount}
              min={HEADCOUNT_STEP}
              max={MAX_HEADCOUNT}
              step={HEADCOUNT_STEP}
              hint="Places too small for this are left out."
              maxHint="That is more than anywhere here holds."
            />
          </Card>
        </Step>
      )}

      {step === 4 && (
        <Step
          title="Need anything besides a room?"
          blurb="Only what you actually want help with. Leave it empty if you have it covered.">
          <View style={styles.pills}>
            {VENDORS.map((value) => (
              <Pill
                key={value}
                label={`${VENDOR_EMOJI[value]} ${VENDOR_LABELS[value]}`}
                selected={wantedVendors.includes(value)}
                onPress={() => toggleVendor(value)}
              />
            ))}
          </View>
          <Text variant="caption" style={styles.gap}>
            We do not have vendors on here yet. Saying what you need is how we work out who to
            go and find.
          </Text>
        </Step>
      )}

      {step === 5 && (
        <Step
          title="Post it and let us organise it for you"
          blurb={
            user
              ? 'It goes up as looking for a host. We go and find you the space — and you will see offers here as they come in.'
              : 'It goes up as looking for a host and we go and find you the space. You will sign in first — nothing you have filled in is lost.'
          }>
          <Card style={styles.card}>
            <Field
              label="What is it called"
              value={title}
              onChangeText={setTitle}
              placeholder="Zine-making night"
            />
            <Field
              label="What happens (optional)"
              value={description}
              onChangeText={setDescription}
              placeholder="Two hours, bring scissors, we supply the paper."
              multiline
              style={styles.multiline}
            />

            <View style={styles.summary}>
              <Badge label={EVENT_STATUS_LABELS[status]} tint={EVENT_STATUS_TINTS[status]} />
              <Text variant="caption">
                {date ? formatDate(date) : 'No date'}
                {startMinutes != null ? ` · ${formatWindow(startMinutes, durationHours)}` : ''} ·
                up to {headcount}
                {nearLabel.trim() ? ` · near ${nearLabel.trim()}` : ''}
              </Text>
              {categories.length > 0 && (
                <Text variant="caption">
                  Looking for: {categories.map((c) => CATEGORY_LABELS[c]).join(', ')}
                </Text>
              )}
              {wantedVendors.length > 0 && (
                <Text variant="caption">
                  Also wants: {wantedVendors.map((v) => VENDOR_LABELS[v]).join(', ')}
                </Text>
              )}
            </View>
          </Card>
        </Step>
      )}

      {error && (
        <Text variant="label" color={Colors.eyebrow} style={styles.error}>
          {error}
        </Text>
      )}

      <View style={styles.actions}>
        {step > 0 && (
          <Button
            label="Back"
            variant="secondary"
            style={styles.action}
            onPress={() => {
              setError(null);
              setStep(step - 1);
            }}
          />
        )}
        {posting ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : step === STEPS.length - 1 ? (
          <Button
            label={user ? 'Post your event' : 'Sign in and post'}
            style={styles.action}
            onPress={() => {
              const issue = blockingIssue();
              if (issue) {
                setError(issue);
                return;
              }
              post();
            }}
          />
        ) : (
          <Button label="Continue" style={styles.action} onPress={next} />
        )}
      </View>

      <View style={styles.footer} />
    </Screen>
  );
}

function Step({
  title,
  blurb,
  children,
}: {
  title: string;
  blurb: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.step}>
      <Text variant="display" style={styles.stepTitle}>
        {title}
      </Text>
      <Text variant="body" color={Colors.inkMuted}>
        {blurb}
      </Text>
      <View style={styles.stepBody}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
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
  step: { marginTop: Spacing.md },
  stepTitle: { marginBottom: Spacing.xs },
  stepBody: { marginTop: Spacing.lg },
  options: { gap: Spacing.md },
  card: { gap: Spacing.md },
  mapFrame: {
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  timeRow: { flexDirection: 'row', gap: Spacing.sm, paddingRight: Spacing.lg },
  gap: { marginTop: Spacing.md },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  summary: { gap: Spacing.xs, marginTop: Spacing.sm },
  error: { marginTop: Spacing.lg },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
  action: { flex: 1 },
  spinner: { flex: 1, paddingVertical: Spacing.md },
  footer: { height: Spacing.xxxl },
});
