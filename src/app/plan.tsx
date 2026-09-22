import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { AddressAutocomplete } from '@/components/address-autocomplete';
import { PageNav } from '@/components/page-nav';
import { PinMap } from '@/components/pin-map';
import { SpaceCard } from '@/components/space-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { DatePicker, toISODate } from '@/components/ui/date-picker';
import { Field } from '@/components/ui/field';
import { OptionCard } from '@/components/ui/option-card';
import { Badge, Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import {
  EVENT_KIND_BLURBS,
  EVENT_KIND_EMOJI,
  EVENT_KIND_LABELS,
  EVENT_STATUS_LABELS,
  EVENT_STATUS_TINTS,
  PROFILE,
  VENDOR_EMOJI,
  VENDOR_LABELS,
} from '@/data/mock';
import { useSpaces } from '@/hooks/use-spaces';
import { TIME_SLOTS, TIME_SLOT_LABELS } from '@/lib/availability';
import { describeDistance, distanceKm } from '@/lib/distance';
import { createEvent } from '@/lib/events';
import { useAuth } from '@/state/auth';
import { eventStatus, type EventKind, type LatLng, type TimeSlot, type VendorKind, type Weekday } from '@/types';

const KINDS: EventKind[] = ['party', 'meeting', 'workshop', 'other'];
const VENDORS: VendorKind[] = ['catering', 'photography', 'music', 'av', 'furniture', 'other'];
const STEPS = ['What', 'Where', 'When', 'Help', 'Matches', 'Post'] as const;

const DEFAULT_HEADCOUNT = 20;
const HEADCOUNT_STEP = 5;

/** JS numbers the week from Sunday; our Weekday type does not. */
const WEEKDAY_BY_INDEX: Weekday[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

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

  const { kind: kindParam } = useLocalSearchParams<{ kind?: string }>();
  const initialKind = KINDS.includes(kindParam as EventKind) ? (kindParam as EventKind) : null;

  const [kind, setKind] = useState<EventKind | null>(initialKind);
  const [step, setStep] = useState(initialKind ? 1 : 0);

  const [nearLabel, setNearLabel] = useState('');
  const [nearPin, setNearPin] = useState<LatLng | null>(null);

  const [date, setDate] = useState<Date | null>(null);
  const [slot, setSlot] = useState<TimeSlot | null>(null);
  const [headcount, setHeadcount] = useState(DEFAULT_HEADCOUNT);

  const [wantedVendors, setWantedVendors] = useState<VendorKind[]>([]);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { data: allSpaces, loading } = useSpaces(PROFILE.city);

  /**
   * Places that could actually take this, nearest first.
   *
   * Capacity is a hard exclusion: a host's number is a ceiling, so a room too
   * small is not a worse match, it is not a match. The chosen day is checked
   * against the days a listing says it can host. Distance only sorts — a
   * listing without a coarse coordinate is ranked last rather than dropped,
   * since missing data is not the same as being far away.
   */
  const matches = useMemo(() => {
    const weekday = date ? WEEKDAY_BY_INDEX[date.getDay()] : null;

    return allSpaces
      .filter((space) => space.capacity >= headcount)
      .filter((space) => {
        if (!weekday) return true;
        const days = space.availability?.days ?? [];
        return days.length === 0 || days.includes(weekday);
      })
      .map((space) => ({
        space,
        km:
          nearPin && space.approxLat != null && space.approxLng != null
            ? distanceKm(nearPin, { lat: space.approxLat, lng: space.approxLng })
            : null,
      }))
      .sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
  }, [allSpaces, headcount, date, nearPin]);

  const status = eventStatus({ wantedVendors });

  function toggleVendor(value: VendorKind) {
    setWantedVendors((current) =>
      current.includes(value) ? current.filter((v) => v !== value) : [...current, value],
    );
  }

  function blockingIssue(): string | null {
    if (step === 0 && !kind) return 'Pick what you’re organizing.';
    if (step === 2 && !date) return 'Pick the date.';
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

      const eventId = await createEvent({
        title: title.trim(),
        description: description.trim(),
        organizerId: account.uid,
        organizerName: account.displayName?.trim() || 'Someone',
        // No venueId: that absence is what "looking for a host" means.
        neighbourhood: '',
        city: PROFILE.city,
        date: formatDate(date),
        dateISO: toISODate(date),
        time: slot ? TIME_SLOT_LABELS[slot] : 'To be agreed',
        ...(kind ? { kind } : {}),
        ...(nearLabel.trim() ? { nearLabel: nearLabel.trim() } : {}),
        ...(nearPin ? { nearLat: nearPin.lat, nearLng: nearPin.lng } : {}),
        ...(wantedVendors.length > 0 ? { wantedVendors } : {}),
        capacity: headcount,
        visibility: 'public',
      });

      router.replace(`/event/${eventId}`);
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

      {step === 2 && (
        <Step title="When, and how many?" blurb="The date is the thing a host has to say yes to.">
          <Card style={styles.card}>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Date
            </Text>
            <DatePicker value={date} onChange={setDate} />

            <Text variant="eyebrow" color={Colors.inkFaint} style={styles.gap}>
              Time of day
            </Text>
            <View style={styles.pills}>
              {TIME_SLOTS.map((value) => (
                <Pill
                  key={value}
                  label={TIME_SLOT_LABELS[value]}
                  selected={slot === value}
                  onPress={() => setSlot(value)}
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
        </Step>
      )}

      {step === 3 && (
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

      {step === 4 && (
        <Step
          title="Places that fit ✦"
          blurb={`${kind ? EVENT_KIND_LABELS[kind] : 'Event'} for ${headcount}${
            date ? ` on ${formatDate(date)}` : ''
          }`}>
          {loading ? (
            <ActivityIndicator color={Colors.ink} style={styles.spinner} />
          ) : matches.length === 0 ? (
            <Card style={styles.card} flat>
              <Text variant="body" color={Colors.inkMuted}>
                Nothing on here fits that yet. You can still post the event and let a host come
                to you — which is the more useful outcome anyway, because it tells us what we are
                missing.
              </Text>
            </Card>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.strip}>
              {matches.slice(0, 8).map(({ space, km }) => (
                <View key={space.id} style={styles.match}>
                  <SpaceCard space={space} onPress={() => router.push(`/space/${space.id}`)} />
                  {km != null && (
                    <Text variant="caption" style={styles.distance}>
                      📍 {describeDistance(km)}
                    </Text>
                  )}
                </View>
              ))}
            </ScrollView>
          )}
        </Step>
      )}

      {step === 5 && (
        <Step
          title="Post it and let hosts come to you"
          blurb={
            user
              ? 'It goes up as looking for a host. Anyone with a space can see it and offer.'
              : 'It goes up as looking for a host. You will sign in first — nothing you have filled in is lost.'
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
                {date ? formatDate(date) : 'No date'} · up to {headcount}
                {nearLabel.trim() ? ` · near ${nearLabel.trim()}` : ''}
              </Text>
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
        <Text variant="label" color={Colors.accent} style={styles.error}>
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
  gap: { marginTop: Spacing.md },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  strip: { gap: Spacing.md, paddingRight: Spacing.lg },
  match: { width: 260, gap: Spacing.xs },
  distance: { paddingHorizontal: Spacing.xs },
  summary: { gap: Spacing.xs, marginTop: Spacing.sm },
  error: { marginTop: Spacing.lg },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
  action: { flex: 1 },
  spinner: { flex: 1, paddingVertical: Spacing.md },
  footer: { height: Spacing.xxxl },
});
