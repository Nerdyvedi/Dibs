import { Image } from 'expo-image';
import { useRouter } from 'expo-router';
import { Modal, Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import type { ShowcaseVenue } from '@/data/showcase-venues';

/**
 * A venue that is not on Dibs yet, for the homepage grid.
 *
 * Deliberately thinner than SpaceCard: no favourite heart (there is no listing
 * to save), no neighbourhood or type (we were not given them and will not
 * guess), and an "Illustration" label on the photo, which is AI-generated and
 * must not pass for the real room.
 */
export function ShowcaseVenueCard({
  venue,
  imageHeight = 150,
  onPress,
}: {
  venue: ShowcaseVenue;
  imageHeight?: number;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${venue.name}. Not on Dibs yet, availability unconfirmed.`}
      onPress={onPress}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={{ height: imageHeight }}>
        <Image
          source={venue.image}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          transition={200}
          accessibilityIgnoresInvertColors
        />
        <UnconfirmedBadge />
        <View style={styles.illustration}>
          <Text variant="caption" color={Colors.onInk} style={styles.illustrationText}>
            Illustration
          </Text>
        </View>
      </View>
      <View style={styles.body}>
        <Text variant="spaceName" numberOfLines={2} style={styles.name}>
          {venue.name}
        </Text>
        <Text variant="caption">Not on Dibs yet</Text>
      </View>
    </Pressable>
  );
}

function UnconfirmedBadge() {
  return (
    <View style={styles.status}>
      <View style={styles.statusDot} />
      <Text variant="label" style={styles.statusLabel}>
        Availability unconfirmed
      </Text>
    </View>
  );
}

/**
 * What opens when someone taps a showcase venue. It cannot be a space page —
 * there is no listing — so it says so plainly and offers the two things that
 * do work: plan an event (we find a place that says yes), or, for the person
 * who runs this venue, put it on Dibs.
 */
export function ShowcaseVenueSheet({
  venue,
  onClose,
}: {
  venue: ShowcaseVenue | null;
  onClose: () => void;
}) {
  const router = useRouter();

  function go(href: '/plan' | '/list-your-space') {
    onClose();
    router.push(href);
  }

  return (
    <Modal visible={venue != null} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        {venue && (
          // Stops taps inside the sheet from reaching the backdrop.
          <Pressable style={styles.sheet} onPress={() => {}}>
            <View style={styles.sheetImage}>
              <Image
                source={venue.image}
                style={StyleSheet.absoluteFill}
                contentFit="cover"
                accessibilityIgnoresInvertColors
              />
              <View style={styles.illustration}>
                <Text variant="caption" color={Colors.onInk} style={styles.illustrationText}>
                  Illustration, not a photo of this venue
                </Text>
              </View>
            </View>

            <View style={styles.sheetBody}>
              <Text variant="title">{venue.name}</Text>
              <Text variant="body" color={Colors.inkMuted}>
                This space isn’t on Dibs yet. Its owner hasn’t claimed it, so we can’t confirm when
                it’s free or what it costs. Tell us what you’re planning and we’ll find somewhere
                that can say yes.
              </Text>

              <View style={styles.actions}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => go('/plan')}
                  style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
                  <Text variant="heading" color={Colors.onInk}>
                    Plan an event →
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => go('/list-your-space')}
                  style={({ pressed }) => [styles.secondary, pressed && styles.pressed]}>
                  <Text variant="heading">I run this space</Text>
                </Pressable>
              </View>
            </View>

            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
              style={styles.close}>
              <RNText style={styles.closeGlyph}>✕</RNText>
            </Pressable>
          </Pressable>
        )}
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    flex: 1,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    overflow: 'hidden',
    ...hardShadow(4),
  },
  pressed: {
    opacity: 0.9,
  },
  status: {
    position: 'absolute',
    top: Spacing.sm,
    left: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingLeft: 6,
    paddingRight: Spacing.sm,
    paddingVertical: 4,
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  statusDot: {
    width: 14,
    height: 14,
    borderRadius: Radii.pill,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    borderColor: Colors.inkMuted,
  },
  statusLabel: {
    fontSize: 11,
    lineHeight: 14,
  },
  illustration: {
    position: 'absolute',
    right: Spacing.sm,
    bottom: Spacing.sm,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: Radii.sm,
    backgroundColor: 'rgba(36, 36, 32, 0.6)',
  },
  illustrationText: {
    fontSize: 10,
    lineHeight: 13,
  },
  body: {
    flex: 1,
    paddingHorizontal: Spacing.md,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    gap: 2,
  },
  name: {
    fontSize: 17,
    lineHeight: 22,
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: 'rgba(36, 36, 32, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: 460,
    overflow: 'hidden',
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    ...hardShadow(10),
  },
  sheetImage: {
    height: 200,
  },
  sheetBody: {
    padding: Spacing.xl,
    gap: Spacing.md,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  primary: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  secondary: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  close: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(255, 255, 255, 0.94)',
  },
  closeGlyph: {
    fontSize: 14,
    color: Colors.ink,
  },
});
