import { useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Pill } from '@/components/ui/pill';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import type { EventVisibility, Space, Thread } from '@/types';

type PublishEventSheetProps = {
  visible: boolean;
  onClose: () => void;
  thread: Thread;
  /** The listing, for its photo and its ceiling. */
  space: Space | null;
  onPublish: (values: { capacity: number; visibility: EventVisibility }) => Promise<void>;
};

/** "20 people" → 20. The request stores a phrase; an event needs a number. */
function headcountOf(text: string | undefined, fallback: number): number {
  const digits = text?.replace(/\D/g, '');
  return digits ? Number.parseInt(digits, 10) : fallback;
}

/**
 * Turns an agreed request into a published event.
 *
 * Publishing is deliberate rather than automatic on approval: a monthly book
 * club that fills itself has no reason to be listed, and publishing someone's
 * event for them is not a decision to take on their behalf.
 */
export function PublishEventSheet({
  visible,
  onClose,
  thread,
  space,
  onPublish,
}: PublishEventSheetProps) {
  const ceiling = space?.capacity ?? 100;
  const [capacity, setCapacity] = useState(() =>
    Math.min(headcountOf(thread.request?.headcount, 10), ceiling),
  );
  const [visibility, setVisibility] = useState<EventVisibility>('public');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function publish() {
    setBusy(true);
    setError(null);
    try {
      await onPublish({ capacity, visibility });
      onClose();
    } catch {
      setError('Couldn’t publish that. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} accessibilityLabel="Close" />

        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text variant="title">Publish this event</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text variant="heading" color={Colors.inkMuted}>
                ✕
              </Text>
            </Pressable>
          </View>

          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            <View style={styles.summary}>
              <Text variant="spaceName">{thread.request?.title}</Text>
              <Text variant="caption">
                {thread.spaceName} · {thread.request?.date} · {thread.request?.time}
              </Text>
            </View>

            <View style={styles.section}>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                Who can see it
              </Text>
              <View style={styles.pills}>
                <Pill
                  label="Anyone"
                  selected={visibility === 'public'}
                  onPress={() => setVisibility('public')}
                />
                <Pill
                  label="Invite only"
                  selected={visibility === 'invite'}
                  onPress={() => setVisibility('invite')}
                />
              </View>
              <Text variant="caption">
                {visibility === 'public'
                  ? 'Listed on The Space Fix. Anyone can claim a place until it’s full.'
                  : 'Not listed anywhere. Only people you send the link to can claim a place.'}
              </Text>
            </View>

            <View style={styles.section}>
              <Text variant="eyebrow" color={Colors.inkFaint}>
                How many places
              </Text>
              <Stepper
                value={capacity}
                onChange={setCapacity}
                min={1}
                max={ceiling}
                hint={`${thread.spaceName} holds ${ceiling}.`}
              />
              <Text variant="caption">
                Once these are gone they’re gone. You can lower this later, but not raise it.
              </Text>
            </View>

            {error && (
              <Text variant="label" color={Colors.accent}>
                {error}
              </Text>
            )}
          </ScrollView>

          <View style={styles.footer}>
            {busy ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Button label={`✦ Publish ${capacity} places`} onPress={publish} />
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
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
    maxHeight: '88%',
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(4),
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5DED4',
  },
  body: {
    padding: Spacing.lg,
    gap: Spacing.xl,
  },
  summary: {
    gap: Spacing.xs,
  },
  section: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  footer: {
    padding: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#E5DED4',
  },
});
