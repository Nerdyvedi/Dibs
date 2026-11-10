import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Colors, Radii, Spacing } from '@/constants/theme';
import type { ConciergeRequest } from '@/lib/concierge';
import { STATUS_LABELS, STATUS_STEPS, type ConciergeStatus } from '@/lib/concierge-model';
import { formatTime } from '@/lib/time';

/** Fills for each status: green only for booked, which means "done". */
const STATUS_TINTS: Record<ConciergeStatus, string> = {
  submitted: '#EFE6DA',
  planning: '#F8E0D5',
  awaiting_decision: '#FBE9A8',
  booked: '#DCEFD9',
  closed: '#E6E2DC',
};

export function StatusBadge({ status }: { status: ConciergeStatus }) {
  return (
    <View style={[styles.badge, { backgroundColor: STATUS_TINTS[status] }]}>
      <Text variant="label" style={styles.badgeText}>
        {STATUS_LABELS[status]}
      </Text>
    </View>
  );
}

/** Submitted → being planned → awaiting your decision → booked. */
export function StatusSteps({ status }: { status: ConciergeStatus }) {
  const current = STATUS_STEPS.indexOf(status);
  return (
    <View style={styles.steps} accessibilityLabel={`Status: ${STATUS_LABELS[status]}`}>
      {STATUS_STEPS.map((step, index) => {
        const done = status !== 'closed' && index <= current;
        return (
          <View key={step} style={styles.step}>
            <View style={[styles.bar, done && styles.barDone]} />
            <Text variant="caption" color={index === current ? Colors.ink : Colors.inkFaint}>
              {STATUS_LABELS[step]}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

/** "Birthday for 30 people". */
export function requestTitle(request: ConciergeRequest): string {
  return `${request.occasion} for ${request.headcount} people`;
}

/** "Sat, Nov 21 · 7pm", from the stored date and optional start time. */
export function requestWhen(request: ConciergeRequest): string {
  const match = request.dateISO.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const day = match
    ? new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3])).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : request.dateISO;
  return request.startMinutes != null ? `${day} · ${formatTime(request.startMinutes)}` : day;
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.md,
    paddingVertical: 4,
    borderRadius: Radii.pill,
  },
  badgeText: {
    fontSize: 12,
    lineHeight: 16,
  },
  steps: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  step: {
    flex: 1,
    gap: Spacing.xs,
  },
  bar: {
    height: 4,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surfaceSunken,
  },
  barDone: {
    backgroundColor: Colors.accent,
  },
});
