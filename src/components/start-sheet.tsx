import { useRouter } from 'expo-router';
import { Modal, Pressable, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { useRequireAuth } from '@/hooks/use-require-auth';

/**
 * The two verbs, in one place.
 *
 * "Host" means different people to different readers — the venue owner here,
 * the event runner elsewhere — so neither option uses the word. What someone
 * is doing is either bringing an event that needs a room, or offering a room.
 */
export function StartSheet({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const router = useRouter();
  const requireAuth = useRequireAuth();

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={styles.backdropFill} onPress={onClose} accessibilityLabel="Close" />

        <View style={styles.sheet}>
          <Option
            emoji="✦"
            title="Find a space"
            blurb="You have something to run and need somewhere to run it."
            onPress={() => {
              onClose();
              router.push('/');
            }}
          />

          <Option
            emoji="🏠"
            title="Offer your space"
            blurb="A café, a gallery, a backyard, your living room."
            onPress={() => {
              onClose();
              requireAuth(() => router.push('/host/onboarding'), '/');
            }}
          />

          <Pressable accessibilityRole="button" onPress={onClose} style={styles.cancel}>
            <Text variant="label" color={Colors.inkMuted}>
              Not now
            </Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

function Option({
  emoji,
  title,
  blurb,
  onPress,
}: {
  emoji: string;
  title: string;
  blurb: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [styles.option, pressed && styles.pressed]}>
      <Text variant="title">
        {emoji} {title}
      </Text>
      <Text variant="body" color={Colors.inkMuted} style={styles.blurb}>
        {blurb}
      </Text>
    </Pressable>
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
    padding: Spacing.lg,
    gap: Spacing.md,
    backgroundColor: Colors.background,
    borderTopLeftRadius: Radii.xl,
    borderTopRightRadius: Radii.xl,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(4),
  },
  option: {
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
  },
  pressed: {
    opacity: 0.8,
  },
  blurb: {
    marginTop: Spacing.xs,
  },
  cancel: {
    alignSelf: 'center',
    padding: Spacing.sm,
  },
});
