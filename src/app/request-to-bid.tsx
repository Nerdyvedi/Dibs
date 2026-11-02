import { useLocalSearchParams, useRouter, type Href } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, TextInput, View } from 'react-native';

import { Art, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts, MaxFormWidth } from '@/constants/theme';
import { useBidder } from '@/hooks/use-bidder';
import { requestToBid } from '@/lib/bidders';
import { useAuth } from '@/state/auth';

/**
 * Applying to bid.
 *
 * Three fields, because three is what we actually use: a name to call
 * you, an email to reach you, and a number to confirm you are a person.
 * Anything else would be collected to look thorough rather than to be
 * used, and every extra box loses applicants.
 *
 * The phone is not verified here. Firebase phone auth needs reCAPTCHA
 * on web and costs per message, and we are reading every application by
 * hand anyway — automating the check while hand-approving the person is
 * the wrong half to automate. Nothing on this page claims the number is
 * verified, because until somebody has texted it, it is not.
 */
export default function RequestToBidScreen() {
  const router = useRouter();
  const { lot } = useLocalSearchParams<{ lot?: string }>();
  const { user, signInWithGoogle } = useAuth();
  const { data: existing } = useBidder(user?.uid);

  const [name, setName] = useState(user?.displayName?.trim() ?? '');
  // Prefilled from the account: less typing, and an address they have
  // already proved they control beats one they typed.
  const [email, setEmail] = useState(user?.email ?? '');
  const [phone, setPhone] = useState('');

  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  const back: Href = lot ? (`/lot/${lot}` as Href) : '/';
  const alreadyApplied = existing != null && !done;

  async function onSubmit() {
    setProblem(null);

    if (!name.trim()) return setProblem('We need a name to call you by.');
    if (!email.trim().includes('@')) return setProblem('That email doesn’t look right.');
    // Deliberately loose. Numbers are written a dozen ways and a strict
    // pattern rejects real people; a human reads this before it counts.
    if (phone.replace(/\D/g, '').length < 7) {
      return setProblem('We need a phone number we can reach you on.');
    }

    setBusy(true);
    try {
      const account = user ?? (await signInWithGoogle());
      await requestToBid(account.uid, { name, email, phone });
      setDone(true);
    } catch (caught) {
      console.error('[request-to-bid] failed', caught);
      setProblem('That didn’t send. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (done || alreadyApplied) {
    return (
      <View style={styles.page}>
        <View style={styles.form}>
          <RNText style={styles.title}>
            {existing?.status === 'approved'
              ? 'You’re approved to bid'
              : existing?.status === 'declined'
                ? 'We couldn’t approve you'
                : 'Request sent'}
          </RNText>
          <RNText style={styles.body}>
            {existing?.status === 'approved'
              ? 'Go ahead — the bid box is on every open lot.'
              : existing?.status === 'declined'
                ? 'You can still watch any auction here.'
                : 'We read every one by hand, and we’ll text the number you gave us to confirm it. You can keep watching the auction while you wait.'}
          </RNText>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.replace(back)}
            style={({ pressed }) => [styles.submit, pressed && styles.pressed]}>
            <RNText style={styles.submitLabel}>
              {lot ? 'Back to the auction' : 'Browse auctions'}
            </RNText>
          </Pressable>
        </View>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}>
      <View style={styles.form}>
        <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.replace(back)}>
          <RNText style={styles.back}>← Back</RNText>
        </Pressable>

        <RNText style={styles.title}>Request to bid</RNText>
        <RNText style={styles.body}>
          Auctions here are open for anyone to watch, but bidding is invitation-only — it is what
          stops invented bids, and it is why the numbers on a lot mean something. Tell us how to
          reach you and we’ll come back to you.
        </RNText>

        <Field label="Your name" value={name} onChangeText={setName} placeholder="Maya Chen" />
        <Field
          label="Email"
          value={email}
          onChangeText={setEmail}
          placeholder="you@example.com"
          keyboardType="email-address"
          autoCapitalize="none"
        />
        <Field
          label="Phone"
          value={phone}
          onChangeText={setPhone}
          placeholder="(215) 555 0134"
          keyboardType="phone-pad"
        />
        <RNText style={styles.hint}>
          We’ll text this to check it’s really you. It is never shown on a lot or to an artist.
        </RNText>

        {problem ? <RNText style={styles.problem}>{problem}</RNText> : null}

        <Pressable
          accessibilityRole="button"
          onPress={busy ? undefined : onSubmit}
          style={({ pressed }) => [styles.submit, pressed && styles.pressed]}>
          <RNText style={styles.submitLabel}>{busy ? 'Sending…' : 'Send request'}</RNText>
        </Pressable>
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
      {/* Merged rather than spread over, so a caller's style adds to the
          input's own instead of replacing it. */}
      <TextInput
        placeholderTextColor={Art.inkFaint}
        style={[styles.input, style]}
        {...rest}
      />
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
  title: { fontFamily: Fonts.displayBold, fontSize: 32, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: Art.inkMuted },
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
  hint: { fontFamily: Fonts.body, fontSize: 12, lineHeight: 18, color: Art.inkFaint },
  problem: { fontFamily: Fonts.body, fontSize: 13, color: Art.live },
  submit: {
    marginTop: ArtSpacing.sm,
    alignItems: 'center',
    paddingVertical: 15,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  pressed: { opacity: 0.85 },
  submitLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.onInk },
});
