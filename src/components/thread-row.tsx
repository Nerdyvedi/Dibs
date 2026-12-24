import { Pressable, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Spacing, StatusTints } from '@/constants/theme';
import { counterpartOf, type RequestStatus, type Thread } from '@/types';

export const STATUS_LABELS: Record<RequestStatus, string> = {
  new: 'New',
  pending: 'Pending',
  approved: 'Approved',
  declined: 'Declined',
};

export function ThreadRow({
  thread,
  uid,
  selected = false,
  onPress,
}: {
  thread: Thread;
  /** Decides which side of the conversation the row is written from. */
  uid: string;
  selected?: boolean;
  onPress?: () => void;
}) {
  const counterpart = counterpartOf(thread, uid);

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
      <Avatar emoji={thread.spaceEmoji} size={40} />
      <View style={styles.content}>
        <View style={styles.topLine}>
          <Text variant="bodyStrong" numberOfLines={1} style={styles.name}>
            {counterpart.name} · {thread.spaceName}
          </Text>
          {thread.origin === 'profile' ? (
            <Badge label="Enquiry" tint={StatusTints.flat} />
          ) : (
            <Badge label={STATUS_LABELS[thread.status]} tint={StatusTints[thread.status]} />
          )}
        </View>
        <Text variant="caption" numberOfLines={1}>
          {thread.lastMessage}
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
