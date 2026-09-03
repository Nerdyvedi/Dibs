import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Spacing, StatusTints } from '@/constants/theme';
import { getSpace } from '@/data/mock';
import type { RequestStatus, Thread } from '@/types';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'New',
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
};

export function ThreadRow({
  thread,
  selected = false,
  onPress,
}: {
  thread: Thread;
  /** Highlights the row being read in the desktop two-column inbox. */
  selected?: boolean;
  onPress?: () => void;
}) {
  const space = getSpace(thread.spaceId);

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        thread.status === 'new' && styles.rowUnread,
        selected && styles.rowSelected,
        pressed && styles.pressed,
      ]}>
      <Avatar emoji={thread.counterpartAvatar} size={40} />
      <View style={styles.content}>
        <View style={styles.topLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {thread.counterpartName} · {space?.name ?? 'Space'}
          </Text>
          <Badge label={STATUS_LABELS[thread.status]} tint={StatusTints[thread.status]} />
        </View>
        <Text variant="caption" numberOfLines={1}>
          {thread.preview}
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.surface,
    borderBottomWidth: Border.width,
    borderBottomColor: Colors.surfaceSunken,
  },
  rowUnread: {
    backgroundColor: Colors.brandSoft,
  },
  rowSelected: {
    backgroundColor: Colors.accentSoft,
  },
  pressed: {
    opacity: 0.8,
  },
  content: {
    flex: 1,
    gap: 2,
  },
  topLine: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  name: {
    flexShrink: 1,
  },
});
