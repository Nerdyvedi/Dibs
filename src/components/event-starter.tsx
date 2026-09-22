import { useRouter } from 'expo-router';
import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { EVENT_KIND_EMOJI, EVENT_KIND_LABELS } from '@/data/mock';
import type { EventKind } from '@/types';

const KINDS: EventKind[] = ['party', 'meeting', 'workshop', 'other'];

/**
 * The front door: the first question of the planning flow, asked inline.
 *
 * This replaced a Where / When / What search bar. The bar asked someone to
 * describe a room, which is the wrong question — they do not know what room
 * they want, they know what they are throwing. Answering "party" narrows the
 * room, the day and the vendors all at once, and it is a tap rather than three
 * dropdowns.
 *
 * Asking here rather than behind a button means the flow starts with something
 * already answered, which is the cheapest possible first step.
 */
export function EventStarter() {
  const router = useRouter();

  return (
    <View style={styles.card}>
      <Text variant="heading">What are you organizing?</Text>

      <View style={styles.grid}>
        {KINDS.map((kind) => (
          <Pressable
            key={kind}
            accessibilityRole="button"
            accessibilityLabel={EVENT_KIND_LABELS[kind]}
            onPress={() => router.push(`/plan?kind=${kind}`)}
            style={({ pressed }) => [styles.tile, pressed && styles.pressed]}>
            <RNText style={styles.glyph}>{EVENT_KIND_EMOJI[kind]}</RNText>
            <Text variant="label">{EVENT_KIND_LABELS[kind]}</Text>
          </Pressable>
        ))}
      </View>

      {/* For anyone who would rather just look around than be asked. */}
      <Pressable
        accessibilityRole="button"
        onPress={() => router.push('/plan')}
        hitSlop={8}
        style={styles.skip}>
        <Text variant="label" color={Colors.eyebrow}>
          Not sure yet — show me what's out there →
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    ...hardShadow(3),
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  tile: {
    flexGrow: 1,
    flexBasis: 140,
    alignItems: 'center',
    gap: Spacing.xs,
    paddingVertical: Spacing.lg,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  pressed: {
    transform: [{ translateX: 1 }, { translateY: 1 }],
    opacity: 0.85,
  },
  glyph: {
    fontSize: 26,
  },
  skip: {
    alignSelf: 'flex-start',
  },
});
