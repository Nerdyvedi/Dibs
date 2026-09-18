import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { AddressAutocomplete } from '@/components/address-autocomplete';
import { PinMap } from '@/components/pin-map';
import { QuestionButton } from '@/components/question-button';
import { SpaceImage } from '@/components/space-image';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { OptionCard } from '@/components/ui/option-card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { OSM_FIXTHEMAP_URL } from '@/constants/maps';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import {
  CATEGORY_EMOJI,
  CATEGORY_LABELS,
  EXCLUSIVITY_BLURBS,
  EXCLUSIVITY_EMOJI,
  EXCLUSIVITY_LABELS,
  FEE_LABELS,
  PROFILE,
} from '@/data/mock';
import { NEIGHBOURHOODS, OTHER_NEIGHBOURHOOD } from '@/data/neighbourhoods';
import { addressIssue, formatAddress } from '@/lib/address';
import { locateZip, type LatLng } from '@/lib/geocode';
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
import type { Exclusivity, FeeModel, SpaceCategory, TimeSlot, Weekday } from '@/types';

const CATEGORIES: SpaceCategory[] = ['cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];
const FEE_MODELS: FeeModel[] = ['free', 'revShare', 'flat'];
const EXCLUSIVITIES: Exclusivity[] = ['whole', 'room', 'corner'];

const STEPS = ['Space', 'Access', 'Basics', 'Where', 'When', 'Money', 'Finish'] as const;

/** Sensible middle for a room that hasn't said yet, and a step worth a tap. */
const DEFAULT_CAPACITY = 20;
const CAPACITY_STEP = 5;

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
  const [exclusivity, setExclusivity] = useState<Exclusivity | null>(null);
  const [name, setName] = useState('');
  const [neighbourhood, setNeighbourhood] = useState('');
  /** Only used when they pick "Somewhere else" off the list. */
  const [otherNeighbourhood, setOtherNeighbourhood] = useState('');
  const [capacity, setCapacity] = useState(DEFAULT_CAPACITY);
  const [description, setDescription] = useState('');
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [feeModel, setFeeModel] = useState<FeeModel>('free');
  const [feeAmount, setFeeAmount] = useState('');
  // Held locally: the listing has no id to store photos under until it exists.
  const [photoUris, setPhotoUris] = useState<string[]>([]);
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressNotes, setAddressNotes] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  /** Where the ZIP put the map, which the pin may then be dragged away from. */
  const [zipCentre, setZipCentre] = useState<LatLng | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  /** What goes on the listing: the pill, or what they typed instead. */
  const chosenNeighbourhood =
    neighbourhood === OTHER_NEIGHBOURHOOD ? otherNeighbourhood.trim() : neighbourhood;

  /**
   * Centre the map once a ZIP is complete — the ZIP only, never the street.
   * Runs on a finished five-digit value rather than per keystroke, because
   * the geocoding policy forbids building autocomplete on the public API.
   *
   * Skipped entirely once there is a pin. Picking an address already gave us
   * the parcel, and the map ignores a centre when it has a pin, so the
   * request would be a wasted call against a donated service.
   */
  useEffect(() => {
    if (pin) return;
    if (!/^\d{5}$/.test(postalCode.trim())) return;

    let current = true;
    locateZip(postalCode).then((found) => {
      if (current && found) setZipCentre(found);
    });
    return () => {
      current = false;
    };
  }, [postalCode, pin]);

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  /** Each step states what it needs before it will let you past. */
  function blockingIssue(): string | null {
    if (step === 0 && !category) return 'Pick what kind of space this is.';
    if (step === 1 && !exclusivity) return 'Pick how much of the place an event gets.';
    if (step === 2) {
      if (!name.trim()) return 'Give your space a name.';
      if (!chosenNeighbourhood) return 'Which neighbourhood is it in?';
    }
    // The address is required now rather than an optional afterthought: a
    // listing nobody can be sent to is not a listing.
    if (step === 3) return addressIssue(addressLine1, postalCode);
    if (step === 4 && days.length === 0) return 'Pick at least one day you could host.';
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
          ...(exclusivity ? { exclusivity } : {}),
          neighbourhood: chosenNeighbourhood,
          city: profile?.city || PROFILE.city,
          capacity,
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
        {
          line1: addressLine1.trim(),
          ...(addressLine2.trim() ? { line2: addressLine2.trim() } : {}),
          postalCode: postalCode.trim(),
          notes: addressNotes.trim(),
          ...(pin ? { lat: pin.lat, lng: pin.lng } : {}),
        },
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
          blurb="What kind of space it is, how much of it an event gets, and where it is. Mostly tapping, barely any typing."
        />
        <IntroStep
          number="2"
          title="Say when it’s free and what you charge"
          blurb="The days and times you’d actually have someone in. You approve every request individually."
        />
        <IntroStep
          number="3"
          title="Add photos and publish"
          blurb="A real photo does more than anything else. Your street address stays private until you approve someone."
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
      <ExitBar
        onExit={() => (step === 0 ? setStarted(false) : setStep(step - 1))}
        back={step > 0}
        context={STEPS[step]}
      />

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

      {/*
        The venue answer to Airbnb's "what type of place will guests have".
        It is the thing hosts never think to mention and organizers most need
        to know — most café events are a corner of a room that stays open,
        which is fine for a craft night and wrong for a reading.
      */}
      {step === 1 && (
        <StepBody
          title="What will organizers get?"
          blurb="Be straight about this one. It decides which events are a fit, and saves you turning down the ones that aren't.">
          <View style={styles.options}>
            {EXCLUSIVITIES.map((value) => (
              <OptionCard
                key={value}
                title={EXCLUSIVITY_LABELS[value]}
                blurb={EXCLUSIVITY_BLURBS[value]}
                glyph={EXCLUSIVITY_EMOJI[value]}
                selected={exclusivity === value}
                onPress={() => setExclusivity(value)}
              />
            ))}
          </View>
        </StepBody>
      )}

      {step === 2 && (
        <StepBody
          title="The basics"
          blurb="Organizers see the name and the neighbourhood. The street address comes next, and stays private.">
          <Field label="Name" value={name} onChangeText={setName} placeholder="Rowhouse Roasters" />

          <View style={styles.block}>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Neighbourhood
            </Text>
            <View style={styles.pills}>
              {NEIGHBOURHOODS.map((area) => (
                <Pill
                  key={area}
                  label={area}
                  selected={neighbourhood === area}
                  onPress={() => setNeighbourhood(area)}
                />
              ))}
              <Pill
                label={OTHER_NEIGHBOURHOOD}
                selected={neighbourhood === OTHER_NEIGHBOURHOOD}
                onPress={() => setNeighbourhood(OTHER_NEIGHBOURHOOD)}
              />
            </View>
            {neighbourhood === OTHER_NEIGHBOURHOOD && (
              <Field
                label="Which one"
                value={otherNeighbourhood}
                onChangeText={setOtherNeighbourhood}
                placeholder="Mantua"
              />
            )}
          </View>

          <View style={styles.block}>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              How many people fit
            </Text>
            <Stepper
              value={capacity}
              onChange={setCapacity}
              min={CAPACITY_STEP}
              max={400}
              step={CAPACITY_STEP}
              hint="Roughly is fine. Organizers can never ask for more than this."
              maxHint="That’s the ceiling here. Message us if you need more."
            />
          </View>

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

      {/*
        Its own step, and required. It used to be one optional field at the
        bottom of the photos screen, which meant most listings had no address
        at all — and the address is what the organizer is handed the moment
        their request is approved.
      */}
      {step === 3 && (
        <StepBody
          title="Where is it?"
          blurb="Only shared with an organizer once you approve their request. It never appears on your public listing.">
          {/*
            Picking an address fills the ZIP and drops the pin on the parcel,
            so the typing stops at "4823 balt". Everything below still works by
            hand if the lookup is unavailable.
          */}
          <AddressAutocomplete
            value={addressLine1}
            onChangeText={setAddressLine1}
            onResolved={(resolved) => {
              if (resolved.postalCode) setPostalCode(resolved.postalCode);
              if (resolved.pin) setPin(resolved.pin);
            }}
          />
          <Field
            label="Floor, suite or unit (optional)"
            value={addressLine2}
            onChangeText={setAddressLine2}
            placeholder="2nd floor"
          />
          <Field
            label="ZIP code"
            value={postalCode}
            onChangeText={setPostalCode}
            placeholder="19143"
            keyboardType="number-pad"
            inputMode="numeric"
            maxLength={5}
            autoComplete="postal-code"
          />
          <View style={styles.block}>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Is the pin in the right spot?
            </Text>
            <Text variant="caption">
              {pin
                ? 'Drag it again if it’s off. Only an organizer you’ve approved ever sees this.'
                : 'Drag or tap to put it on your door. We don’t look your street up — you know which entrance is yours.'}
            </Text>
            <View style={styles.mapFrame}>
              <PinMap value={pin} onChange={setPin} center={zipCentre} />
            </View>
            <Pressable
              accessibilityRole="link"
              onPress={() => Linking.openURL(OSM_FIXTHEMAP_URL)}
              hitSlop={6}>
              <Text variant="caption" color={Colors.eyebrow}>
                Map wrong? Report it to OpenStreetMap →
              </Text>
            </Pressable>
          </View>

          <Field
            label="How do they get in? (optional)"
            value={addressNotes}
            onChangeText={setAddressNotes}
            placeholder="Corner entrance, ring the bell after close."
            multiline
            style={styles.multiline}
          />
          <Text variant="caption">
            That last one matters more than it looks — a locked front door with no note is the
            most common way an evening starts badly.
          </Text>
        </StepBody>
      )}

      {step === 4 && (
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

      {step === 5 && (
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

      {step === 6 && category && (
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

          <Card style={styles.summary} flat>
            <Text variant="eyebrow" color={Colors.inkFaint}>
              Organizers will see
            </Text>
            <Text variant="spaceName" style={styles.gap}>
              {name || 'Your space'}
            </Text>
            <Text variant="caption">
              📍 {chosenNeighbourhood || '—'}, {profile?.city || PROFILE.city}
            </Text>
            <Text variant="caption">
              👥 up to {capacity} · {FEE_LABELS[feeModel]} · {formatAvailability({ days, slots })}
            </Text>
            {exclusivity && (
              <Text variant="caption">
                {EXCLUSIVITY_EMOJI[exclusivity]} {EXCLUSIVITY_LABELS[exclusivity]}
              </Text>
            )}
          </Card>

          <View style={styles.privateBlock}>
            <Text variant="eyebrow">Stays private</Text>
            <Text variant="body" color={Colors.inkMuted}>
              {formatAddress({
                line1: addressLine1.trim(),
                line2: addressLine2.trim() || undefined,
                postalCode: postalCode.trim(),
                notes: addressNotes.trim(),
              })}
            </Text>
            <Text variant="caption">
              Handed over the moment you approve a request, and not before.
            </Text>
          </View>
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

/**
 * Leaving, going back a step, and asking us something — this flow has no tab
 * bar to escape to, and the person in it is doing us a favour.
 */
function ExitBar({
  onExit,
  back = false,
  context,
}: {
  onExit: () => void;
  back?: boolean;
  context?: string;
}) {
  return (
    <View style={styles.exitBar}>
      <Pressable accessibilityRole="button" onPress={onExit} hitSlop={8}>
        <Text variant="label">{back ? '← Back' : '✕ Not now'}</Text>
      </Pressable>
      {/* Only inside the flow: before "Get started" there is no account to
          attribute a question to, and nothing yet to be confused by. */}
      {context ? <QuestionButton context={context} /> : null}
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
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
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
  options: { gap: Spacing.md },
  mapFrame: {
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
  block: { gap: Spacing.sm },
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
