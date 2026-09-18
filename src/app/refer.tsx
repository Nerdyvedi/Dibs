import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Field } from '@/components/ui/field';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { LIST_YOUR_SPACE_URL } from '@/constants/app';
import { Colors, MaxFormWidth, Spacing } from '@/constants/theme';
import { shareInvite, type ShareResult } from '@/lib/share';

/**
 * A message someone can actually send, rather than a form that emails a
 * stranger on their behalf.
 *
 * Venue supply here comes from people asking places they already go to — the
 * café that knows them is a far easier yes than a cold approach from us. So
 * the useful thing to build is not an invite system, it is a draft they can
 * edit and send from their own name, through whatever they already use.
 */
const DEFAULT_MESSAGE = `Hey — do you ever let people run things in your space? There's a site called The Space Fix where places list a room for events and organisers come to you with a date.

You set which days work and the most people you'll take, and you can turn down anything that doesn't suit. Free to list. Thought of you:`;

/** What to say once the share has happened, per outcome. */
const CONFIRMATION: Record<ShareResult, string | null> = {
  shared: 'Sent to your share sheet.',
  copied: 'Copied — paste it into a text, an email, a DM, wherever.',
  cancelled: null,
  unavailable: 'Couldn’t reach the clipboard. Select the message above and copy it by hand.',
};

export default function ReferScreen() {
  const [message, setMessage] = useState(DEFAULT_MESSAGE);
  const [result, setResult] = useState<ShareResult | null>(null);
  const [busy, setBusy] = useState(false);

  async function send() {
    setBusy(true);
    setResult(null);
    try {
      setResult(await shareInvite({ message, url: LIST_YOUR_SPACE_URL }));
    } catch {
      setResult('unavailable');
    } finally {
      setBusy(false);
    }
  }

  const confirmation = result ? CONFIRMATION[result] : null;

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Refer a venue' }} />

      <PageNav />

      <Text variant="display">Refer a venue ✦</Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.intro}>
        Every space on here is here because somebody asked. If you know a café, a bookshop, a
        gallery with a back room — the ask is much smaller coming from you than from us.
      </Text>

      <Card style={styles.card}>
        <Field
          label="Your message"
          value={message}
          onChangeText={setMessage}
          multiline
          numberOfLines={8}
          style={styles.input}
        />

        <View style={styles.linkRow}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Link added when you send
          </Text>
          <Text variant="caption">{LIST_YOUR_SPACE_URL}</Text>
        </View>

        <Button label={busy ? 'Opening…' : 'Share it'} onPress={send} />

        {confirmation && (
          <Text variant="label" color={result === 'unavailable' ? Colors.accent : Colors.eyebrow}>
            {confirmation}
          </Text>
        )}
      </Card>

      <Text variant="caption" style={styles.footnote}>
        Edit it first — it works better when it sounds like you.
      </Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  intro: {
    marginTop: Spacing.sm,
  },
  card: {
    marginTop: Spacing.xl,
    gap: Spacing.lg,
  },
  input: {
    minHeight: 168,
    textAlignVertical: 'top',
  },
  linkRow: {
    gap: Spacing.xs,
  },
  footnote: {
    marginTop: Spacing.lg,
    textAlign: 'center',
  },
});
