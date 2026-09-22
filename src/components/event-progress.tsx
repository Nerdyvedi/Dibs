import { StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { EVENT_STAGE_LABELS } from '@/data/mock';
import { stageIndex, stagesFor, type SpaceEvent } from '@/types';

type EventProgressProps = {
  event: Pick<SpaceEvent, 'stage' | 'wantedVendors'>;
};

/**
 * What is happening to a posted event, as a list of things done.
 *
 * Posting an event is the point where an organizer hands the work over and
 * loses sight of it, which is the moment a marketplace feels like it has
 * swallowed your request. Every step here is a person having done something,
 * so it is written in the past tense and ticked rather than promised.
 *
 * The vendor steps are absent for an event that asked for no vendors. Showing
 * somebody two steps they will never complete makes a tracker that is moving
 * look like one that is stuck.
 */
export function EventProgress({ event }: EventProgressProps) {
  const stages = stagesFor(event);
  const current = stageIndex(event);
  const done = current >= stages.length - 1;

  return (
    <View style={styles.panel}>
      <View style={styles.heading}>
        <RNText style={styles.tick}>✓</RNText>
        <Text variant="bodyStrong">
          {done ? 'Your event is ready' : 'Event posted'}
        </Text>
      </View>
      <Text variant="caption">
        {done
          ? 'Everything is in place. Go and run it.'
          : 'We’re working on organising it. This is where it is up to.'}
      </Text>

      <View style={styles.steps}>
        {stages.map((stage, index) => {
          const complete = index <= current;
          const active = index === current && !done;

          return (
            <View key={stage} style={styles.step}>
              {/* A tick, not a filled dot: these are things that happened. */}
              <RNText style={[styles.marker, complete ? styles.markerDone : styles.markerTodo]}>
                {complete ? '✓' : '○'}
              </RNText>
              <Text
                variant={active ? 'bodyStrong' : 'body'}
                color={complete ? Colors.ink : Colors.inkFaint}>
                {EVENT_STAGE_LABELS[stage]}
              </Text>
              {active && (
                <Text variant="caption" color={Colors.eyebrow}>
                  in progress
                </Text>
              )}
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: Spacing.xs,
    padding: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  heading: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  tick: {
    fontSize: 15,
    color: Colors.success,
  },
  steps: {
    marginTop: Spacing.md,
    gap: Spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  marker: {
    fontSize: 13,
    width: 14,
    textAlign: 'center',
  },
  markerDone: {
    color: Colors.success,
  },
  markerTodo: {
    color: Colors.inkFaint,
  },
});
