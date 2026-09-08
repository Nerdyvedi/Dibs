import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { SpaceImage } from '@/components/space-image';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import { CATEGORY_EMOJI, CATEGORY_LABELS, FEE_LABELS, PROFILE } from '@/data/mock';
import { useSpace } from '@/hooks/use-spaces';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
} from '@/lib/availability';
import { pickPhotoFromLibrary, takePhoto, uploadSpacePhoto } from '@/lib/photos';
import { createSpace, setSpaceAddress, updateSpace, watchSpaceAddress } from '@/lib/spaces';
import { useAuth } from '@/state/auth';
import type { FeeModel, SpaceCategory, TimeSlot, Weekday } from '@/types';

const CATEGORIES: SpaceCategory[] = ['cafe', 'gallery', 'shop', 'studio', 'lobby', 'backyard'];
const FEE_MODELS: FeeModel[] = ['free', 'revShare', 'flat'];

/** Create (`/host/listing/new`) and edit (`/host/listing/:id`) in one screen. */
export default function ListingEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const isNew = id === 'new';
  const { data: existing, loading } = useSpace(isNew ? undefined : id);

  const [name, setName] = useState('');
  const [category, setCategory] = useState<SpaceCategory>('cafe');
  const [neighbourhood, setNeighbourhood] = useState('');
  const [capacity, setCapacity] = useState('');
  const [feeModel, setFeeModel] = useState<FeeModel>('free');
  const [feeAmount, setFeeAmount] = useState('');
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [addressLine1, setAddressLine1] = useState('');
  const [addressNotes, setAddressNotes] = useState('');
  const [description, setDescription] = useState('');
  const [greatFor, setGreatFor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Local file until save; the remote URL once uploaded.
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [photoUrl, setPhotoUrl] = useState<string | undefined>(undefined);

  // Populate once the listing arrives; the form is uncontrolled until then.
  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setCategory(existing.category);
    setNeighbourhood(existing.neighbourhood);
    setCapacity(String(existing.capacity));
    setFeeModel(existing.fee.model);
    setFeeAmount(existing.fee.amount != null ? String(existing.fee.amount) : '');
    setDays(existing.availability.days);
    setSlots(existing.availability.slots);
    setDescription(existing.description);
    setGreatFor(existing.greatFor.join(', '));
    setPhotoUrl(existing.photoUrl);
  }, [existing]);

  // The address lives in a private subcollection, so it loads separately and
  // only resolves for the host.
  useEffect(() => {
    if (isNew || !id) return;
    return watchSpaceAddress(id, (address) => {
      if (!address) return;
      setAddressLine1(address.line1);
      setAddressNotes(address.notes);
    });
  }, [id, isNew]);

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  async function choosePhoto(source: 'library' | 'camera') {
    try {
      const picked = source === 'camera' ? await takePhoto() : await pickPhotoFromLibrary();
      if (picked) {
        setPhotoUri(picked.uri);
        setError(null);
      }
    } catch (pickError) {
      setError(pickError instanceof Error ? pickError.message : 'Couldn’t open your photos.');
    }
  }

  async function save() {
    if (!user) return;

    if (!name.trim() || !neighbourhood.trim() || !capacity.trim()) {
      setError('A listing needs a name, a neighbourhood and a capacity.');
      return;
    }

    const capacityNumber = Number.parseInt(capacity, 10);
    if (Number.isNaN(capacityNumber) || capacityNumber <= 0) {
      setError('Capacity should be a number of guests.');
      return;
    }

    const amount = Number.parseInt(feeAmount, 10);
    const draft = {
      name: name.trim(),
      emoji: CATEGORY_EMOJI[category],
      category,
      neighbourhood: neighbourhood.trim(),
      city: PROFILE.city,
      capacity: capacityNumber,
      fee: {
        model: feeModel,
        ...(feeModel !== 'free' && !Number.isNaN(amount) ? { amount } : {}),
      },
      availability: { days, slots },
      description: description.trim(),
      greatFor: greatFor
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean),
    };

    setError(null);
    setBusy(true);
    try {
      const address = { line1: addressLine1.trim(), notes: addressNotes.trim() };

      // The upload needs a space id, so a new listing is created first and the
      // photo attached in a second write.
      if (isNew) {
        const spaceId = await createSpace(
          draft,
          {
            uid: user.uid,
            name: user.displayName?.trim() || 'Host',
            avatarEmoji: CATEGORY_EMOJI[category],
          },
          address.line1 ? address : undefined,
        );

        if (photoUri) {
          const url = await uploadSpacePhoto(spaceId, user.uid, photoUri);
          await updateSpace(spaceId, { photoUrl: url });
        }

        router.replace(`/space/${spaceId}`);
      } else {
        await updateSpace(id, draft);
        if (address.line1) {
          await setSpaceAddress(id, address);
        }
        if (photoUri) {
          const url = await uploadSpacePhoto(id, user.uid, photoUri);
          await updateSpace(id, { photoUrl: url });
        }
        router.back();
      }
    } catch {
      setError('Couldn’t save that. Check your connection and try again.');
      setBusy(false);
    }
  }

  if (!isNew && loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Listing' }} />
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  if (!isNew && existing && user && existing.ownerId !== user.uid) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Listing' }} />
        <Text variant="heading">This isn’t your listing to edit.</Text>
      </Screen>
    );
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: isNew ? 'List a space' : 'Edit listing' }} />
      <PageNav fallback="/host" />

      <Text variant="display">{isNew ? 'List your space ✦' : 'Edit your listing'}</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        Organizers in {PROFILE.city} see this when they browse.
      </Text>

      <Card style={styles.card}>
        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Photo
          </Text>
          <View style={styles.photoFrame}>
            <SpaceImage
              photoUrl={photoUri ?? photoUrl}
              emoji={CATEGORY_EMOJI[category]}
              category={category}
              height={170}
              emojiSize={56}
            />
          </View>
          <View style={styles.photoActions}>
            <Pressable
              accessibilityRole="button"
              onPress={() => choosePhoto('library')}
              style={({ pressed }) => [styles.photoButton, pressed && styles.pressed]}>
              <Text variant="label">🖼 Choose photo</Text>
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
          <Text variant="caption" style={styles.photoHint}>
            A real photo does more than anything else here. Without one the listing shows the
            category tile.
          </Text>
        </View>

        <Field label="Name" value={name} onChangeText={setName} placeholder="Rowhouse Roasters" />

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Type
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pills}>
            {CATEGORIES.map((value) => (
              <Pill
                key={value}
                label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                selected={category === value}
                onPress={() => setCategory(value)}
              />
            ))}
          </ScrollView>
        </View>

        <Field
          label="Neighbourhood"
          value={neighbourhood}
          onChangeText={setNeighbourhood}
          placeholder="Cedar Park"
        />
        <Field
          label="Capacity"
          value={capacity}
          onChangeText={setCapacity}
          placeholder="28"
          keyboardType="number-pad"
          inputMode="numeric"
        />

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            What you charge
          </Text>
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
        </View>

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

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Days you’re free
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
        </View>

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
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
        </View>
        <Field
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="Corner café with exposed brick and a reading nook in the back."
          multiline
          style={styles.multiline}
        />
        <Field
          label="Great for (comma separated)"
          value={greatFor}
          onChangeText={setGreatFor}
          placeholder="☕️ Coffee chats, 📚 Book clubs"
        />

        <View style={styles.privateBlock}>
          <Text variant="eyebrow">Private — shared only after you approve</Text>
          <Text variant="caption" style={styles.privateCopy}>
            Organizers browsing see “{neighbourhood || 'your neighbourhood'}, {PROFILE.city}”. The
            street address goes to an organizer only once you approve their request.
          </Text>
          <Field
            label="Street address"
            value={addressLine1}
            onChangeText={setAddressLine1}
            placeholder="4823 Baltimore Ave"
          />
          <Field
            label="Finding it (optional)"
            value={addressNotes}
            onChangeText={setAddressNotes}
            placeholder="Corner entrance, ring the bell after close."
          />
        </View>

        {error && (
          <Text variant="label" color={Colors.accent}>
            {error}
          </Text>
        )}

        {busy ? (
          <ActivityIndicator color={Colors.ink} style={styles.spinner} />
        ) : (
          <Button label={isNew ? 'Publish listing' : 'Save changes'} onPress={save} />
        )}
      </Card>

      <View style={styles.footer} />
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
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    paddingRight: Spacing.lg,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  photoFrame: {
    marginTop: Spacing.xs,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    overflow: 'hidden',
  },
  photoActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  photoButton: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pressed: {
    opacity: 0.75,
  },
  photoHint: {
    marginTop: Spacing.sm,
  },
  privateBlock: {
    gap: Spacing.md,
    padding: Spacing.lg,
    marginHorizontal: -Spacing.xs,
    borderRadius: Radii.md,
    backgroundColor: Colors.brandSoft,
  },
  privateCopy: {
    marginTop: -Spacing.xs,
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  footer: {
    height: Spacing.xxl,
  },
});
