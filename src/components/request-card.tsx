import { StyleSheet, View } from 'react-native';

import { Card } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import type { SpaceRequest } from '@/types';

/**
 * The structured ask pinned to the top of a thread. Everything an owner needs
 * to say yes — headcount, date, time, money — without reading the messages.
 */
export function RequestCard({ request }: { request: SpaceRequest }) {
  return (
    <Card>
      <Text variant="eyebrow" color={Colors.inkMuted}>
        🗂 Space request
      </Text>
      <Text variant="spaceName" style={styles.title}>
        {request.title}
      </Text>
      <Text variant="body" color={Colors.inkMuted}>
        {request.description}
      </Text>
      <View style={styles.badges}>
        <Badge label={`👥 ${request.headcount}`} />
        <Badge label={`📅 ${request.date}`} />
        <Badge label={`🕕 ${request.time}`} />
        {request.ticketPrice && <Badge label={request.ticketPrice} />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  title: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
});
