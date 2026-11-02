import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import { ArtworkImage } from '@/components/artwork-image';
import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { createLot, setLotPhotos } from '@/lib/lots';
import { parseDollarsToCents } from '@/lib/money';
import { pickArtworkFromLibrary, uploadLotPhoto } from '@/lib/photos';
import { useAuth } from '@/state/auth';

/**
 * How many days the bidding runs for.
 *
 * Days rather than a date picker because the question an artist is
 * actually answering is "how long do I give this", and a calendar makes
 * them compute the answer. Three options, because the right length for
 * a first auction is a thing nobody knows yet and a list of seven
 * invites agonising over a decision that barely matters.
 */
const RUN_LENGTHS = [3, 5, 7] as const;

export default function SellScreen() {
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();

  const [photo, setPhoto] = useState<string | null>(null);
  const [title, setTitle] = useState('');
  const [medium, setMedium] = useState('');
  const [dimensions, setDimensions] = useState('');
  const [description, setDescription] = useState('');
  const [starting, setStarting] = useState('');
  const [reserve, setReserve] = useState('');
  const [days, setDays] = useState<number>(5);

  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [photoProblem, setPhotoProblem] = useState<string | null>(null);

  /**
   * Set once the lot document exists.
   *
   * Posting is two steps — create the lot, then upload its photo — and
   * the second can fail on its own. Without remembering the id, a retry
   * would create a second lot every time the photo failed.
   */
  const [postedLotId, setPostedLotId] = useState<string | null>(null);

  async function onPickPhoto() {
    setPhotoProblem(null);
    try {
      const picked = await pickArtworkFromLibrary();
      if (picked) setPhoto(picked.uri);
    } catch (caught) {
      // The picker throws when permission is refused. Unhandled, that
      // rejection goes nowhere and the button simply looks broken.
      setPhotoProblem(
        caught instanceof Error ? caught.message : 'Couldn’t open your photos.',
      );
    }
  }

  async function onPost() {
    setProblem(null);

    if (!title.trim()) {
      setProblem('Give the piece a title.');
      return;
    }

    const startingCents = parseDollarsToCents(starting);
    if (startingCents == null || startingCents <= 0) {
      setProblem('Set an opening bid, like 50.');
      return;
    }

    const reserveCents = reserve.trim() ? parseDollarsToCents(reserve) : null;
    if (reserve.trim() && reserveCents == null) {
      setProblem('That reserve isn’t a number I can read.');
      return;
    }
    if (reserveCents != null && reserveCents < startingCents) {
      // A reserve under the opening bid is met by the first bid, which
      // means it is not a reserve — better to say so than to accept it
      // and have it quietly do nothing.
      setProblem('A reserve below the opening bid would never do anything.');
      return;
    }

    setBusy(true);
    try {
      const account = user ?? (await signInWithGoogle());

      const endsAt = new Date();
      endsAt.setDate(endsAt.getDate() + days);

      // Reuse the lot from a previous attempt whose photo failed, rather
      // than posting the same piece twice.
      const lotId =
        postedLotId ??
        (await createLot(
          {
            title: title.trim(),
            description: description.trim(),
            medium: medium.trim(),
            dimensions: dimensions.trim(),
            city: PROFILE.city,
            startingCents,
            // A tenth of the opening bid, rounded to a dollar, floor of $1.
            // Fixed increments are either trivial on an expensive lot or
            // brutal on a cheap one.
            incrementCents: Math.max(100, Math.round(startingCents / 10 / 100) * 100),
            ...(reserveCents != null ? { reserveCents } : {}),
            endsAt,
          },
          { uid: account.uid, name: account.displayName?.trim() || 'Someone' },
        ));
      setPostedLotId(lotId);

      // Uploaded after creation, since the photo is stored under the
      // lot's id and there is no id until the document exists. Failing
      // here is reported on its own: the piece is posted either way, and
      // "that didn't save" would send somebody back to post it again.
      if (photo) {
        try {
          const url = await uploadLotPhoto(lotId, account.uid, photo);
          await setLotPhotos(lotId, [url]);
        } catch (caught) {
          setProblem(
            `Your piece is posted, but the photo didn’t upload${
              caught instanceof Error && caught.message ? ` — ${caught.message}` : '.'
            } Press again to retry just the photo, or continue without one.`,
          );
          return;
        }
      }

      router.replace(`/lot/${lotId}`);
    } catch (caught) {
      // There is no error reporting in this app yet, so an exception
      // that only ever reached a `catch` left nothing behind to look at
      // afterwards. Until there is, the console is the record.
      console.error('[sell] posting failed', caught);

      // Firebase puts the useful part on `code`; the prose message is
      // usually "An unknown error occurred", which sends whoever reads
      // it nowhere.
      const code = caught && typeof caught === 'object' && 'code' in caught
        ? String((caught as { code?: unknown }).code)
        : '';
      setProblem(
        code.includes('unauthorized-domain')
          ? 'This domain isn’t authorised for sign-in in the Firebase console yet.'
          : code.includes('popup-closed') || code.includes('cancelled-popup')
            ? 'Sign-in was closed before it finished.'
            : `That didn’t save. ${
                code ||
                (caught instanceof Error && caught.message) ||
                'Check your connection and try again.'
              }`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={styles.page}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled">
        <PageNav />

        <View style={styles.intro}>
          <Text variant="display">Put a piece up ✦</Text>
          <Text variant="caption">
            Bidding decides the price, so you don’t have to. You arrange payment and collection
            with the buyer directly — we don’t take a cut or touch the money.
          </Text>
        </View>

        {/*
          The preview is the same component the lot page uses, at the
          same proportions, so what an artist approves here is what a
          bidder sees. A preview that crops differently from the real
          thing is worse than no preview.
        */}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={photo ? 'Change the photo' : 'Add a photo'}
          onPress={onPickPhoto}>
          {photo ? (
            <ArtworkImage uri={photo} />
          ) : (
            <View style={styles.empty}>
              <RNText style={styles.placeholderIcon}>🖼️</RNText>
              <Text variant="label" color={Colors.inkMuted}>
                Add a photo
              </Text>
            </View>
          )}
        </Pressable>

        {photoProblem ? (
          <Text variant="caption" color={Colors.accent}>
            {photoProblem}
          </Text>
        ) : null}

        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Untitled" />
        <Field
          label="Medium"
          value={medium}
          onChangeText={setMedium}
          placeholder="Oil on canvas"
        />
        <Field
          label="Size"
          value={dimensions}
          onChangeText={setDimensions}
          placeholder="24 × 36 in"
        />
        <Field
          label="About the piece"
          value={description}
          onChangeText={setDescription}
          placeholder="Anything a buyer would want to know."
          multiline
          style={styles.multiline}
        />

        <Field
          label="Opening bid"
          value={starting}
          onChangeText={setStarting}
          placeholder="50"
          keyboardType="numeric"
          inputMode="decimal"
        />
        <Field
          label="Reserve — optional, never shown to bidders"
          value={reserve}
          onChangeText={setReserve}
          placeholder="Leave blank to sell at whatever it reaches"
          keyboardType="numeric"
          inputMode="decimal"
        />

        <View style={styles.lengthBlock}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            How long it runs
          </Text>
          <View style={styles.lengths}>
            {RUN_LENGTHS.map((option) => (
              <Pressable
                key={option}
                accessibilityRole="button"
                accessibilityState={{ selected: days === option }}
                onPress={() => setDays(option)}
                style={[styles.length, days === option && styles.lengthSelected]}>
                <Text variant="label" color={days === option ? Colors.onInk : Colors.ink}>
                  {option} days
                </Text>
              </Pressable>
            ))}
          </View>
        </View>

        {problem ? (
          <Text variant="caption" color={Colors.accent}>
            {problem}
          </Text>
        ) : null}

        <Button
          label={
            busy
              ? 'Posting…'
              : postedLotId
                ? 'Try the photo again'
                : 'Start the bidding'
          }
          onPress={busy ? undefined : onPost}
        />

        {postedLotId ? (
          <Button
            label="Continue without a photo"
            variant="secondary"
            onPress={() => router.replace(`/lot/${postedLotId}`)}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  page: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
    gap: Spacing.lg,
  },
  intro: {
    gap: Spacing.xs,
  },
  empty: {
    height: 240,
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.sm,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
  placeholderIcon: {
    fontSize: 44,
  },
  multiline: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  lengthBlock: {
    gap: Spacing.sm,
  },
  lengths: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  length: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  lengthSelected: {
    backgroundColor: Colors.ink,
  },
});
