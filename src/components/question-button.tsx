import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { askQuestion } from '@/lib/questions';
import { useAuth } from '@/state/auth';

/**
 * A way out of being stuck, on every step of the flow.
 *
 * Someone listing a café is not a user of software — they are a person doing
 * a favour, and the cost of confusion is that they close the tab and nobody
 * ever knows why. The alternative to this is a support email address they have
 * to leave the flow to use, which is the same as nothing.
 *
 * It records which step they were on, because "I'm stuck on the money part" is
 * most of the question and nobody types it.
 */
export function QuestionButton({ context }: { context: string }) {
  const { user } = useAuth();
  const [open, setOpen] = useState(false);
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function close() {
    setOpen(false);
    // Reset only after a send, so a mis-tap never loses what they typed.
    if (sent) {
      setSent(false);
      setBody('');
    }
  }

  async function send() {
    if (!user || !body.trim()) return;

    setBusy(true);
    setError(null);
    try {
      await askQuestion({
        uid: user.uid,
        name: user.displayName?.trim() || 'Someone',
        email: user.email ?? '',
        context,
        body,
      });
      setSent(true);
    } catch {
      setError('Couldn’t send that. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <Pressable
        accessibilityRole="button"
        onPress={() => setOpen(true)}
        style={({ pressed }) => [styles.tab, pressed && styles.pressed]}>
        <Text variant="label">Questions?</Text>
      </Pressable>

      <Modal visible={open} transparent animationType="slide" onRequestClose={close}>
        <View style={styles.backdrop}>
          <Pressable style={styles.backdropFill} accessibilityLabel="Close" onPress={close} />

          <View style={styles.sheet}>
            {sent ? (
              <>
                <Text variant="title">Sent ✦</Text>
                <Text variant="body" color={Colors.inkMuted}>
                  It goes straight to us, and we’ll reply to{' '}
                  {user?.email ? user.email : 'your email'}. Your listing is still here — nothing
                  you’ve filled in was lost.
                </Text>
                <Button label="Back to it" onPress={close} />
              </>
            ) : (
              <>
                <Text variant="title">Ask us anything</Text>
                <Text variant="body" color={Colors.inkMuted}>
                  A real person reads these. We’ll reply by email rather than here, so you don’t
                  have to sit and wait on this screen.
                </Text>

                <Field
                  label="Your question"
                  value={body}
                  onChangeText={setBody}
                  placeholder="Can I list a space I rent rather than own?"
                  multiline
                  numberOfLines={4}
                  style={styles.input}
                />

                <Text variant="caption">
                  We’ll also see that you were on the “{context}” step.
                </Text>

                {error && (
                  <Text variant="label" color={Colors.eyebrow}>
                    {error}
                  </Text>
                )}

                {busy ? (
                  <ActivityIndicator color={Colors.ink} style={styles.spinner} />
                ) : (
                  <Button label="Send it" onPress={send} />
                )}
              </>
            )}
          </View>
        </View>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  tab: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pressed: {
    backgroundColor: Colors.brandSoft,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(28, 25, 23, 0.35)',
  },
  backdropFill: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
  },
  sheet: {
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
    gap: Spacing.md,
    padding: Spacing.lg,
    paddingBottom: Spacing.xxl,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(4),
  },
  input: {
    minHeight: 110,
    textAlignVertical: 'top',
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
});
