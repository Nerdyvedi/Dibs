import { Stack, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { SpaceImage } from '@/components/space-image';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import { CATEGORY_EMOJI, CATEGORY_LABELS, FEE_LABELS, PROFILE } from '@/data/mock';
import { useUserProfile } from '@/hooks/use-user-profile';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
  formatAvailability,
} from '@/lib/availability';
import { pickPhotosFromLibrary, takePhoto, uploadSpacePhoto } from '@/lib/photos';
import { createSpace, setSpacePhotos } from '@/lib/spaces';
import { markAsHost } from '@/lib/users';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { useAuth } from '@/state/auth';
import type { FeeModel, SpaceCategory, TimeSlot, Weekday } from '@/types';

const CATEGORIES: SpaceCategory[] = ['cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];
const FEE_MODELS: FeeModel[] = ['free', 'revShare', 'flat'];

const STEPS = ['Space', 'Details', 'When', 'Money', 'Finish'] as const;

/**
 * First-listing flow. The listing editor asks for everything at once, which is
 * right for editing and wrong for a host who has never done this — so the same
 * fields are asked one decision at a time, each with a reason for asking.
 */
export default function ListYourSpaceScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { data: profile } = useUserProfile(user?.uid);

  const requireAuth = useRequireAuth();
  const [started, setStarted] = useState(false);
  const [step, setStep] = useState(0);
  const [category, setCategory] = useState<SpaceCategory | null>(null);
  const [name, setName] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [capacity, setCapacity] = useState('');
  const [description, setDescription] = useState('');
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [feeModel, setFeeModel] = useState<FeeModel>('free');
  const [feeAmount, setFeeAmount] = useState('');
  // Held locally: the listing has no id to store photos under until it exists.
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [addressLine1, setAddressLine1] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  /** Each step states what it needs before it will let you past. */
  function blockingIssue(): string | null {
    if (step === 0 && !category) return 'Pick what kind of space this is.';
    if (step === 1) {
      if (!name.trim()) return 'Give your space a name.';
      if (!neighbourhood.trim()) return 'Which neighbourhood is it in?';
      const parsed = Number.parseInt(capacity, 10);
      if (Number.isNaN(parsed) || parsed <= 0) return 'Roughly how many people fit?';
    }
    if (step === 2 && days.length === 0) return 'Pick at least one day you could host.';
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

  async function choosePhoto(source: 'library' | 'camera') {
    try {
      if (source === 'camera') {
        const shot = await takePhoto();
        if (shot) setPhotoUris((current) => [...current, shot.uri]);
      } else {
        const picked = await pickPhotosFromLibrary();
        setPhotoUris((current) => [...current, ...picked.map((photo) => photo.uri)]);
      }
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Couldn’t open your photos.');
    }
  }

  async function publish() {
    if (!user || !category) return;

    setBusy(true);
    setError(null);
    try {
      const amount = Number.parseInt(feeAmount, 10);
      const spaceId = await createSpace(
        {
          name: name.trim(),
          emoji: CATEGORY_EMOJI[category],
          category,
          neighbourhood: neighbourhood.trim(),
          city: profile?.city || PROFILE.city,
          capacity: Number.parseInt(capacity, 10),
          fee: {
            model: feeModel,
            ...(feeModel !== 'free' && !Number.isNaN(amount) ? { amount } : {}),
          },
          availability: { days, slots },
          description: description.trim(),
          greatFor: [],
        },
        {
          uid: user.uid,
          name: user.displayName?.trim() || 'Host',
          avatarEmoji: CATEGORY_EMOJI[category],
        },
        addressLine1.trim() ? { line1: addressLine1.trim(), notes: '' } : undefined,
      );

      if (photoUris.length > 0) {
        const urls: string[] = [];
        for (const uri of photoUris) {
          urls.push(await uploadSpacePhoto(spaceId, user.uid, uri));
        }
        await setSpacePhotos(spaceId, urls);
      }

      // Now that they have a listing, the app opens on the hosting side.
      await markAsHost(user.uid, profile?.role);

      router.replace('/host');
    } catch {
      setError('Couldn’t publish that. Check your connection and try again.');
      setBusy(false);
    }
  }

  if (!started) {
    return (
      <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
        <Stack.Screen options={{ title: 'Offer your space' }} />
        <ExitBar onExit={() => router.back()} />

        <Text variant="display" style={styles.introTitle}>
          Offer your space ✦
        </Text>
        <Text variant="body" color={Colors.inkMuted} style={styles.introBlurb}>
          Organizers in {PROFILE.city} are looking for somewhere to hold book clubs, craft
          nights and plant swaps. It takes about five minutes.
        </Text>

        <IntroStep
          number="1"
          title="Tell us about the place"
          blurb="What kind of space it is, roughly where, and how many people fit."
        />
        <IntroStep
          number="2"
          title="Say when it’s free"
          blurb="The days and times you’d actually have someone in. You approve every request."
        />
        <IntroStep
          number="3"
          title="Add photos and publish"
          blurb="A real photo does more than anything else. Your street address stays private."
        />

        <Button
          label="Get started"
          style={styles.introCta}
          onPress={() => requireAuth(() => setStarted(true), '/list-your-space')}
        />
      </Screen>
    );
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Offer your space' }} />
      <ExitBar onExit={() => (step === 0 ? setStarted(false) : setStep(step - 1))} back={step > 0} />

      <View style={styles.progress}>
        {STEPS.map((label, index) => (
          <View
            key={label}
            style={[
              styles.progressSegment,
              index <= step && styles.progressSegmentDone,
            ]}
          />
        ))}
      </View>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </Text>

      {step === 0 && (
        <StepBody
          title="What kind of space is it?"
          blurb="This decides where you show up when organizers filter.">
          <View style={styles.pills}>
            {CATEGORIES.map((value) => (
              <Pill
                key={value}
                label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                selected={category === value}
                onPress={() => setCategory(value)}
              />
            ))}
          </View>
        </StepBody>
      )}

      {step === 1 && (
        <StepBody
          title="The basics"
          blurb="Organizers see the neighbourhood, never your street address.">
          <Field label="Name" value={name} onChangeText={setName} placeholder="Rowhouse Roasters" />
          <Field
            label="Neighbourhood"
            value={neighbourhood}
            onChangeText={setNeighbourhood}
            placeholder="Cedar Park"
          />
          <Field
            label="How many people fit"
            value={capacity}
            onChangeText={setCapacity}
            placeholder="28"
            keyboardType="number-pad"
            inputMode="numeric"
          />
          <Field
            label="What it's like (optional)"
            value={description}
            onChangeText={setDescription}
            placeholder="Corner café with exposed brick and a reading nook."
            multiline
            style={styles.multiline}
          />
        </StepBody>
      )}

      {step === 2 && (
        <StepBody
          title="When could you host?"
          blurb="Rough is fine — you approve every request individually anyway.">
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Days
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
            Times of day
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
        </StepBody>
      )}

      {step === 3 && (
        <StepBody
          title="What do you charge?"
          blurb="Three options, so organizers know the terms before they ask.">
          <View style={styles.pills}>
            {FEE_MODELS.map((value) => (
              <Pill
                key={value}
                label={FEE_LABELS[value]}
                selected={feeModel === value}
                onPress={() => setFeeModel(value)}
              />
            ))}
          </View>
          <Text variant="caption" style={styles.gap}>
            {feeModel === 'free'
              ? 'Free — you host at no charge, usually for the footfall.'
              : feeModel === 'revShare'
                ? 'Revenue share — you take a percentage of ticket sales.'
                : 'Flat fee — a fixed amount for the evening.'}
          </Text>
          {feeModel !== 'free' && (
            <Field
              label={feeModel === 'flat' ? 'Amount in dollars' : 'Your share as a percentage'}
              value={feeAmount}
              onChangeText={setFeeAmount}
              placeholder={feeModel === 'flat' ? '50' : '20'}
              keyboardType="number-pad"
              inputMode="numeric"
            />
          )}
        </StepBody>
      )}

      {step === 4 && category && (
        <StepBody
          title="Almost there"
          blurb="A photo does more than anything else to get a request.">
          {photoUris.length > 1 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoStrip}>
              {photoUris.map((uri, index) => (
                <View key={uri} style={styles.photoThumb}>
                  <SpaceImage photoUrl={uri} emoji={CATEGORY_EMOJI[category]} category={category} height={110} />
                  {index === 0 && (
                    <View style={styles.coverTag}>
                      <Text variant="label">Cover</Text>
                    </View>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                    hitSlop={6}
                    onPress={() => setPhotoUris((current) => current.filter((item) => item !== uri))}
                    style={styles.photoRemove}>
                    <Text variant="label" color={Colors.surface}>
                      ✕
                    </Text>
                  </Pressable>
                </View>
              ))}
            </ScrollView>
          ) : (
          <View style={styles.photoFrame}>
            <SpaceImage
              photoUrl={photoUris[0]}
              emoji={CATEGORY_EMOJI[category]}
              category={category}
              height={170}
              emojiSize={56}
            />
          </View>
          )}

          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => choosePhoto('library')}
              style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}>
              <Text variant="label">🖼 Add photos</Text>
            </Pressable>
            {Platform.OS !== 'web' && (
              <Pressable
                accessibilityRole="button"
                onPress={() => choosePhoto('camera')}
                style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}>
                <Text variant="label">📷 Take photo</Text>
              </Pressable>
            )}
          </View>

          {photoUris.length > 0 && (
            <Text variant="caption">
              {photoUris.length} photo{photoUris.length === 1 ? '' : 's'} — the first is the cover
              organizers see when browsing.
            </Text>
          )}

          <View style={styles.privateBlock}>
            <Text variant="eyebrow">Private — only shared once you approve someone</Text>
            <Field
              label="Street address"
              value={addressLine1}
              onChangeText={setAddressLine1}
              placeholder="4823 Baltimore Ave"
            />
          </View>

          <Card style={styles.summary} flat>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Organizers will see
            </Text>
            <Text variant="spaceName" style={styles.gap}>
              {name || 'Your space'}
            </Text>
            <Text variant="caption">
              📍 {neighbourhood || '—'}, {profile?.city || PROFILE.city}
            </Text>
            <Text variant="caption">
              👥 up to {capacity || '—'} · {FEE_LABELS[feeModel]} ·{' '}
              {formatAvailability({ days, slots })}
            </Text>
          </Card>
        </StepBody>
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
              setStep((current) => current - 1);
            }}
          />
        )}
        {busy ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : step === STEPS.length - 1 ? (
          <Button label="Publish listing" style={styles.action} onPress={publish} />
        ) : (
          <Button label="Continue" style={styles.action} onPress={next} />
        )}
      </View>
      <View style={styles.footer} />
    </Screen>
  );
}

function StepBody({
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
      <Card style={styles.card}>{children}</Card>
    </View>
  );
}

/** Leaving, and going back a step — this flow has no tab bar to escape to. */
function ExitBar({ onExit, back = false }: { onExit: () => void; back?: boolean }) {
  return (
    <View style={styles.exitBar}>
      <Pressable accessibilityRole="button" onPress={onExit} hitSlop={8}>
        <Text variant="label">{back ? '← Back' : '✕ Not now'}</Text>
      </Pressable>
    </View>
  );
}

function IntroStep({ number, title, blurb }: { number: string; title: string; blurb: string }) {
  return (
    <View style={styles.introStep}>
      <View style={styles.introNumber}>
        <Text variant="heading">{number}</Text>
      </View>
      <View style={styles.introStepText}>
        <Text variant="heading">{title}</Text>
        <Text variant="body" color={Colors.inkMuted}>
          {blurb}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  exitBar: {
    paddingBottom: Spacing.lg,
  },
  introTitle: {
    marginTop: Spacing.sm,
  },
  introBlurb: {
    marginTop: Spacing.sm,
    marginBottom: Spacing.xl,
  },
  introStep: {
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingVertical: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5DED4',
  },
  introNumber: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  introStepText: {
    flex: 1,
    gap: Spacing.xs,
  },
  introCta: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
  screen: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  progress: { flexDirection: 'row', gap: Spacing.xs, marginBottom: Spacing.sm },
  progressSegment: {
    flex: 1,
    height: 6,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  progressSegmentDone: { backgroundColor: Colors.brand },
  step: { marginTop: Spacing.md },
  stepTitle: { marginBottom: Spacing.xs },
  card: { marginTop: Spacing.lg, gap: Spacing.lg },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm },
  gap: { marginTop: Spacing.sm },
  multiline: { minHeight: 90, textAlignVertical: 'top' },
  photoStrip: {
    gap: Spacing.md,
    paddingVertical: Spacing.xs,
    paddingRight: Spacing.lg,
  },
  photoThumb: {
    width: 150,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
  photoRemove: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(28, 25, 23, 0.75)',
  },
  coverTag: {
    position: 'absolute',
    left: Spacing.xs,
    bottom: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brand,
  },
  photoFrame: {
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  photoActions: { flexDirection: 'row', gap: Spacing.sm },
  photoButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pressed: { opacity: 0.75 },
  privateBlock: {
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    backgroundColor: Colors.brandSoft,
  },
  summary: { backgroundColor: Colors.surfaceSunken },
  error: { marginTop: Spacing.lg },
  actions: { flexDirection: 'row', gap: Spacing.md, marginTop: Spacing.xl },
  action: { flex: 1 },
  spinner: { flex: 1, paddingVertical: Spacing.md },
  footer: { height: Spacing.xxxl },
});
