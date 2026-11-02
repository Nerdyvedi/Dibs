import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View } from 'react-native';

import { ArtworkImage } from '@/components/artwork-image';
import { Art, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts, MaxFormWidth } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { createLot, setLotPhotos } from '@/lib/lots';
import { parseDollarsToCents } from '@/lib/money';
import { pickArtworkFromLibrary, uploadLotPhoto } from '@/lib/photos';
import { useAuth } from '@/state/auth';
import { incrementFor } from '@/types';

/**
 * How long the bidding runs for.
 *
 * Days rather than a calendar, because the question an artist is
 * actually answering is "how long do I give this" and a date picker
 * makes them compute the answer. Three options: the right length for a
 * first auction is a thing nobody knows yet, and seven choices invite
 * agonising over a decision that barely matters.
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

  // How the buyer gets it, and where the money goes. Both are asked
  // here because both are promises to a bidder, and a bidder deciding
  // what to pay needs to know whether they are also paying postage.
  const [pickup, setPickup] = useState(true);
  const [shipping, setShipping] = useState(false);
  const [fulfilmentNotes, setFulfilmentNotes] = useState('');
  const [venmo, setVenmo] = useState('');
  const [paypal, setPaypal] = useState('');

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
      setPhotoProblem(caught instanceof Error ? caught.message : 'Couldn’t open your photos.');
    }
  }

  async function onPost() {
    setProblem(null);

    if (!title.trim()) return setProblem('Give the piece a title.');

    const startingCents = parseDollarsToCents(starting);
    if (startingCents == null || startingCents <= 0) {
      return setProblem('Set an opening bid, like 50.');
    }

    const reserveCents = reserve.trim() ? parseDollarsToCents(reserve) : null;
    if (reserve.trim() && reserveCents == null) {
      return setProblem('That reserve isn’t a number I can read.');
    }
    if (reserveCents != null && reserveCents < startingCents) {
      // A reserve under the opening bid is met by the first bid, which
      // means it is not a reserve — better to say so than to accept it
      // and have it quietly do nothing.
      return setProblem('A reserve below the opening bid would never do anything.');
    }
    if (!pickup && !shipping) {
      return setProblem('Say whether the buyer collects it or you post it — ideally which.');
    }
    if (!venmo.trim() && !paypal.trim()) {
      // The winner pays the artist directly, so with neither handle
      // there is nowhere for the money to go and the sale stalls at the
      // last step.
      return setProblem('Add a Venmo or PayPal so the winner knows where to send the money.');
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
            // Kept for older readers; the ladder in incrementFor() is what
            // actually decides the next bid, here and in the rules.
            incrementCents: incrementFor(startingCents),
            ...(reserveCents != null ? { reserveCents } : {}),
            endsAt,
            fulfilment: { pickup, shipping, notes: fulfilmentNotes.trim() },
            payTo: {
              ...(venmo.trim() ? { venmo: venmo.trim() } : {}),
              ...(paypal.trim() ? { paypal: paypal.trim() } : {}),
            },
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
            `Your piece is submitted, but the photo didn’t upload${
              caught instanceof Error && caught.message ? ` — ${caught.message}` : '.'
            } Press again to retry just the photo, or continue without one.`,
          );
          return;
        }
      }

      router.replace(`/lot/${lotId}`);
    } catch (caught) {
      // There is no error reporting in this app yet, so an exception
      // that only ever reached a `catch` left nothing behind to look at.
      console.error('[sell] posting failed', caught);

      const code =
        caught && typeof caught === 'object' && 'code' in caught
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
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scroll}
      showsVerticalScrollIndicator={false}
      keyboardShouldPersistTaps="handled">
      <View style={styles.form}>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.replace('/')}>
          <RNText style={styles.back}>← Back</RNText>
        </Pressable>

        <RNText style={styles.title}>Sell your art</RNText>
        <RNText style={styles.body}>
          Bidding decides the price, so you don’t have to. Artful takes no commission and never
          handles the money — the winner pays you directly.
        </RNText>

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
              <RNText style={styles.emptyIcon}>🖼️</RNText>
              <RNText style={styles.emptyLabel}>Add a photo</RNText>
            </View>
          )}
        </Pressable>
        {photoProblem ? <RNText style={styles.problem}>{photoProblem}</RNText> : null}

        <Field label="Title" value={title} onChangeText={setTitle} placeholder="Untitled" />
        <Field label="Medium" value={medium} onChangeText={setMedium} placeholder="Oil on canvas" />
        <Field label="Size" value={dimensions} onChangeText={setDimensions} placeholder="24 × 36 in" />
        <Field
          label="About the piece"
          value={description}
          onChangeText={setDescription}
          placeholder="Anything a buyer would want to know."
          multiline
          style={styles.multiline}
        />

        <Divider label="The auction" />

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

        <View style={styles.field}>
          <RNText style={styles.label}>How long it runs</RNText>
          <View style={styles.choices}>
            {RUN_LENGTHS.map((option) => (
              <Choice
                key={option}
                label={`${option} days`}
                selected={days === option}
                onPress={() => setDays(option)}
              />
            ))}
          </View>
        </View>

        <Divider label="Getting it to the buyer" />

        <View style={styles.field}>
          <RNText style={styles.label}>How can they take it?</RNText>
          <View style={styles.choices}>
            <Choice label="Collection" selected={pickup} onPress={() => setPickup(!pickup)} />
            <Choice label="Posted" selected={shipping} onPress={() => setShipping(!shipping)} />
          </View>
        </View>
        <Field
          label="Details"
          value={fulfilmentNotes}
          onChangeText={setFulfilmentNotes}
          placeholder="Where to collect from, roughly what postage costs, who pays it."
          multiline
          style={styles.multiline}
        />

        <Divider label="Getting paid" />
        <RNText style={styles.hint}>
          Shown to the winner only, after the auction closes. They have 24 hours to pay you.
        </RNText>
        <Field label="Venmo" value={venmo} onChangeText={setVenmo} placeholder="@your-handle" autoCapitalize="none" />
        <Field label="PayPal" value={paypal} onChangeText={setPaypal} placeholder="you@example.com" autoCapitalize="none" />

        {problem ? <RNText style={styles.problem}>{problem}</RNText> : null}

        <Pressable
          accessibilityRole="button"
          onPress={busy ? undefined : onPost}
          style={({ pressed }) => [styles.submit, pressed && styles.pressed]}>
          <RNText style={styles.submitLabel}>
            {busy ? 'Submitting…' : postedLotId ? 'Try the photo again' : 'Submit for review'}
          </RNText>
        </Pressable>

        {postedLotId ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace(`/lot/${postedLotId}`)}
            style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
            <RNText style={styles.secondaryLabel}>Continue without a photo</RNText>
          </Pressable>
        ) : null}

        {/*
          Said up front rather than discovered afterwards. A listing that
          silently waits in a queue looks like a listing that failed.
        */}
        <RNText style={styles.hint}>
          Every listing is read by a person before it goes live, usually the same day.
        </RNText>
      </View>
    </ScrollView>
  );
}

function Field({
  label,
  style,
  ...rest
}: { label: string } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={styles.field}>
      <RNText style={styles.label}>{label}</RNText>
      {/*
        Merged, not spread over. Taking `style` through `...rest` put it
        after `styles.input` and replaced it outright, so every multiline
        field silently lost its border, padding and font.
      */}
      <TextInput
        placeholderTextColor={Art.inkFaint}
        style={[styles.input, style]}
        {...rest}
      />
    </View>
  );
}

function Choice({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={[styles.choice, selected && styles.choiceSelected]}>
      <RNText style={[styles.choiceLabel, selected && styles.choiceLabelSelected]}>{label}</RNText>
    </Pressable>
  );
}

function Divider({ label }: { label: string }) {
  return (
    <View style={styles.divider}>
      <RNText style={styles.dividerLabel}>{label}</RNText>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Art.background },
  scroll: { paddingVertical: ArtSpacing.xxl },
  form: {
    width: '100%',
    maxWidth: MaxFormWidth,
    alignSelf: 'center',
    padding: ArtSpacing.xl,
    gap: ArtSpacing.lg,
  },
  back: { fontFamily: Fonts.body, fontSize: 14, color: Art.inkMuted },
  title: { fontFamily: Fonts.displayBold, fontSize: 34, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: Art.inkMuted },
  hint: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.inkFaint },
  problem: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 20, color: Art.live },

  empty: {
    height: 220,
    alignItems: 'center',
    justifyContent: 'center',
    gap: ArtSpacing.sm,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    borderStyle: 'dashed',
    backgroundColor: Art.surfaceMuted,
  },
  emptyIcon: { fontSize: 40 },
  emptyLabel: { fontFamily: Fonts.bodyMedium, fontSize: 14, color: Art.inkMuted },

  field: { gap: 6 },
  label: { fontFamily: Fonts.bodyMedium, fontSize: 13, color: Art.ink },
  input: {
    minHeight: 46,
    paddingHorizontal: ArtSpacing.md,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.surface,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Art.ink,
  },
  multiline: { minHeight: 96, paddingTop: ArtSpacing.md, textAlignVertical: 'top' },

  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: ArtSpacing.sm },
  choice: {
    paddingVertical: 10,
    paddingHorizontal: ArtSpacing.lg,
    borderRadius: ArtRadii.pill,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surface,
  },
  choiceSelected: { backgroundColor: Art.ink, borderColor: Art.ink },
  choiceLabel: { fontFamily: Fonts.bodyMedium, fontSize: 14, color: Art.ink },
  choiceLabelSelected: { color: Art.onInk },

  divider: {
    marginTop: ArtSpacing.lg,
    paddingTop: ArtSpacing.lg,
    borderTopWidth: 1,
    borderTopColor: Art.line,
  },
  dividerLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },

  submit: {
    marginTop: ArtSpacing.sm,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  secondary: {
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: ArtRadii.sm,
    borderWidth: 1,
    borderColor: Art.lineStrong,
    backgroundColor: Art.surface,
  },
  pressed: { opacity: 0.85 },
  submitLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.onInk },
  secondaryLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },
});
