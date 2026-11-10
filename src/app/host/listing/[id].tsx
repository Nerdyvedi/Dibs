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
import {
  CATEGORIES,
  CATEGORY_EMOJI,
  CATEGORY_LABELS,
  EXCLUSIVITY_EMOJI,
  EXCLUSIVITY_LABELS,
  FEE_LABELS,
  PROFILE,
} from '@/data/mock';
import { useSpace } from '@/hooks/use-spaces';
import {
  TIME_SLOTS,
  TIME_SLOT_LABELS,
  WEEKDAYS,
  WEEKDAY_LABELS,
} from '@/lib/availability';
import { pickPhotosFromLibrary, takePhoto, uploadSpacePhoto } from '@/lib/photos';
import {
  createSpace,
  setSpaceAddress,
  setSpacePhotos,
  updateSpace,
  watchSpaceAddress,
} from '@/lib/spaces';
import { useAuth } from '@/state/auth';
import { PinMap } from '@/components/pin-map';

import type {
  Exclusivity,
  FeeModel,
  LatLng,
  SpaceAddress,
  SpaceCategory,
  TimeSlot,
  Weekday,
} from '@/types';

const FEE_MODELS: FeeModel[] = ['free', 'revShare', 'flat'];
const EXCLUSIVITIES: Exclusivity[] = ['whole', 'room', 'corner'];

/** Create (`/host/listing/new`) and edit (`/host/listing/:id`) in one screen. */
export default function ListingEditorScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();

  const isNew = id === 'new';
  const { data: existing, loading } = useSpace(isNew ? undefined : id);

  const [name, setName] = useState('');
  // Every kind of place this is, in the order picked; the first is the main
  // one, which sets the cover tint and the emoji.
  const [categories, setCategories] = useState<SpaceCategory[]>(['cafe']);
  const category: SpaceCategory = categories[0] ?? 'cafe';
  // Nullable: a listing written before this was asked has no answer, and
  // inventing one would misrepresent the space.
  const [exclusivity, setExclusivity] = useState<Exclusivity | null>(null);
  const [neighbourhood, setNeighbourhood] = useState('');
  const [capacity, setCapacity] = useState('');
  const [feeModel, setFeeModel] = useState<FeeModel>('free');
  const [feeAmount, setFeeAmount] = useState('');
  const [days, setDays] = useState<Weekday[]>([]);
  const [slots, setSlots] = useState<TimeSlot[]>([]);
  const [addressLine1, setAddressLine1] = useState('');
  const [addressLine2, setAddressLine2] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [addressNotes, setAddressNotes] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [description, setDescription] = useState('');
  const [greatFor, setGreatFor] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // Uploaded photos, cover first. `pending` holds files picked before a new
  // listing exists — there is no id to store them under until it is created.
  const [photos, setPhotos] = useState<string[]>([]);
  const [pending, setPending] = useState<string[]>([]);

  // Populate once the listing arrives; the form is uncontrolled until then.
  useEffect(() => {
    if (!existing) return;
    setName(existing.name);
    setCategories(existing.categories);
    setExclusivity(existing.exclusivity ?? null);
    setNeighbourhood(existing.neighbourhood);
    setCapacity(String(existing.capacity));
    setFeeModel(existing.fee.model);
    setFeeAmount(existing.fee.amount != null ? String(existing.fee.amount) : '');
    setDays(existing.availability.days);
    setSlots(existing.availability.slots);
    setDescription(existing.description);
    setGreatFor(existing.greatFor.join(', '));
    setPhotos(existing.photos);
  }, [existing]);

  // The address lives in a private subcollection, so it loads separately and
  // only resolves for the host.
  useEffect(() => {
    if (isNew || !id) return;
    return watchSpaceAddress(id, (address) => {
      if (!address) return;
      setAddressLine1(address.line1);
      setAddressLine2(address.line2 ?? '');
      setPostalCode(address.postalCode ?? '');
      setAddressNotes(address.notes);
      setPin(
        address.lat != null && address.lng != null ? { lat: address.lat, lng: address.lng } : null,
      );
    });
  }, [id, isNew]);

  function toggle<T>(list: T[], value: T): T[] {
    return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
  }

  async function choosePhoto(source: 'library' | 'camera') {
    try {
      // The camera returns one shot; the library can return several.
      let picked: { uri: string }[];
      if (source === 'camera') {
        const shot = await takePhoto();
        picked = shot ? [shot] : [];
      } else {
        picked = await pickPhotosFromLibrary();
      }

      if (picked.length === 0) return;
      setError(null);

      // An existing listing can take the upload immediately, so the photo is
      // saved even if the form is abandoned. A new one has nowhere to put it
      // yet, so it waits for the document to be created.
      if (!isNew && id && user) {
        setBusy(true);
        const uploaded: string[] = [];
        for (const photo of picked) {
          uploaded.push(await uploadSpacePhoto(id, user.uid, photo.uri));
        }
        const next = [...photos, ...uploaded];
        setPhotos(next);
        await setSpacePhotos(id, next);
        setBusy(false);
      } else {
        setPending((current) => [...current, ...picked.map((photo) => photo.uri)]);
      }
    } catch (pickError) {
      setBusy(false);
      setError(pickError instanceof Error ? pickError.message : 'Couldn’t open your photos.');
    }
  }

  async function removePhoto(url: string) {
    const next = photos.filter((photo) => photo !== url);
    setPhotos(next);
    if (!isNew && id) await setSpacePhotos(id, next);
  }

  /** Promotes a photo to the front, which is what browse shows. */
  async function makeCover(url: string) {
    const next = [url, ...photos.filter((photo) => photo !== url)];
    setPhotos(next);
    if (!isNew && id) await setSpacePhotos(id, next);
  }

  async function save() {
    if (!user) return;

    if (!name.trim() || !neighbourhood.trim() || !capacity.trim()) {
      setError('A listing needs a name, a neighbourhood and a capacity.');
      return;
    }

    if (categories.length === 0) {
      setError('Pick at least one kind of space.');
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
      categories,
      ...(exclusivity ? { exclusivity } : {}),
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
      const address: SpaceAddress = {
        line1: addressLine1.trim(),
        ...(addressLine2.trim() ? { line2: addressLine2.trim() } : {}),
        postalCode: postalCode.trim(),
        notes: addressNotes.trim(),
        // Carried explicitly: setSpaceAddress replaces the whole document, so
        // anything not named here is deleted on the next save.
        ...(pin ? { lat: pin.lat, lng: pin.lng } : {}),
      };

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

        // Files picked before the listing existed are uploaded now that it
        // has an id, in the order they were chosen.
        if (pending.length > 0) {
          const urls: string[] = [];
          for (const uri of pending) {
            urls.push(await uploadSpacePhoto(spaceId, user.uid, uri));
          }
          await setSpacePhotos(spaceId, urls);
        }

        router.replace(`/space/${spaceId}`);
      } else {
        // Only the owner saving counts as vouching for the listing; an admin
        // tidying it up on their behalf does not.
        await updateSpace(id, draft, { confirmedByOwner: existing?.ownerId === user.uid });
        if (address.line1) {
          await setSpaceAddress(id, address);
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
          {photos.length === 0 && pending.length === 0 ? (
            <View style={styles.photoFrame}>
              <SpaceImage
                emoji={CATEGORY_EMOJI[category]}
                category={category}
                height={170}
                emojiSize={56}
              />
            </View>
          ) : (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.photoStrip}>
              {photos.map((url, index) => (
                <View key={url} style={styles.thumb}>
                  <SpaceImage
                    photoUrl={url}
                    emoji={CATEGORY_EMOJI[category]}
                    category={category}
                    height={112}
                  />
                  {index === 0 ? (
                    <View style={styles.coverTag}>
                      <Text variant="label" color={Colors.ink}>
                        Cover
                      </Text>
                    </View>
                  ) : (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="Make this the cover"
                      onPress={() => makeCover(url)}
                      style={styles.coverAction}>
                      <Text variant="label" color={Colors.surface}>
                        Make cover
                      </Text>
                    </Pressable>
                  )}
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Remove photo"
                    onPress={() => removePhoto(url)}
                    hitSlop={6}
                    style={styles.thumbRemove}>
                    <Text variant="label" color={Colors.surface}>
                      ✕
                    </Text>
                  </Pressable>
                </View>
              ))}

              {pending.map((uri) => (
                <View key={uri} style={styles.thumb}>
                  <SpaceImage
                    photoUrl={uri}
                    emoji={CATEGORY_EMOJI[category]}
                    category={category}
                    height={112}
                  />
                  <View style={styles.coverTag}>
                    <Text variant="label" color={Colors.ink}>
                      Saves with listing
                    </Text>
                  </View>
                </View>
              ))}
            </ScrollView>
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
          <Text variant="caption" style={styles.photoHint}>
            {photos.length + pending.length > 0
              ? `${photos.length + pending.length} photo${photos.length + pending.length === 1 ? '' : 's'} — the first is the cover organizers see when browsing.`
              : 'Pick several at once. The first is the cover organizers see when browsing; without any, the listing shows the category tile.'}
          </Text>
        </View>

        <Field label="Name" value={name} onChangeText={setName} placeholder="Rowhouse Roasters" />

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Type · pick all that apply
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pills}>
            {CATEGORIES.map((value) => (
              <Pill
                key={value}
                label={`${CATEGORY_EMOJI[value]} ${CATEGORY_LABELS[value]}`}
                selected={categories.includes(value)}
                onPress={() => setCategories((current) => toggle(current, value))}
              />
            ))}
          </ScrollView>
        </View>

        <View>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            What an event gets
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.pills}>
            {EXCLUSIVITIES.map((value) => (
              <Pill
                key={value}
                label={`${EXCLUSIVITY_EMOJI[value]} ${EXCLUSIVITY_LABELS[value]}`}
                selected={exclusivity === value}
                onPress={() => setExclusivity(value)}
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
          />
          <Field
            label="Finding it (optional)"
            value={addressNotes}
            onChangeText={setAddressNotes}
            placeholder="Corner entrance, ring the bell after close."
          />
          <Text variant="caption">
            {pin ? 'Drag the pin if it’s off.' : 'Drop a pin on your door.'}
          </Text>
          <View style={styles.mapFrame}>
            <PinMap value={pin} onChange={setPin} />
          </View>
        </View>

        {error && (
          <Text variant="label" color={Colors.eyebrow}>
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
  photoStrip: {
    gap: Spacing.md,
    paddingVertical: Spacing.sm,
    paddingRight: Spacing.lg,
  },
  thumb: {
    width: 150,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
  thumbRemove: {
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
  coverAction: {
    position: 'absolute',
    left: Spacing.xs,
    bottom: Spacing.xs,
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(28, 25, 23, 0.75)',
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
  mapFrame: {
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
  footer: {
    height: Spacing.xxl,
  },
});
