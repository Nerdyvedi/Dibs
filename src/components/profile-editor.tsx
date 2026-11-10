import { useEffect, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, StyleSheet, View } from 'react-native';

import { Button } from '@/components/ui/button';
import { Field } from '@/components/ui/field';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { normalizeInstagram } from '@/lib/users';

type ProfileEditorProps = {
  visible: boolean;
  onClose: () => void;
  initialName: string;
  initialBio: string;
  initialInstagram: string;
  onSave: (values: { name: string; bio: string; instagram: string }) => Promise<void>;
};

/** Edits the two things a profile actually shows: who you are, and what you run. */
export function ProfileEditor({
  visible,
  onClose,
  initialName,
  initialBio,
  initialInstagram,
  onSave,
}: ProfileEditorProps) {
  const [name, setName] = useState(initialName);
  const [bio, setBio] = useState(initialBio);
  const [instagram, setInstagram] = useState(initialInstagram);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reset to the stored values each time it opens, so a cancelled edit does
  // not linger in the fields.
  useEffect(() => {
    if (visible) {
      setName(initialName);
      setBio(initialBio);
      setInstagram(initialInstagram);
      setError(null);
    }
  }, [visible, initialName, initialBio, initialInstagram]);

  async function save() {
    if (!name.trim()) {
      setError('A name is needed — hosts see this when you ask for their space.');
      return;
    }

    setBusy(true);
    try {
      await onSave({
        name: name.trim(),
        bio: bio.trim(),
        instagram: normalizeInstagram(instagram),
      });
      onClose();
    } catch {
      setError('Couldn’t save that. Check your connection and try again.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={styles.backdropFill}
          onPress={onClose}
          accessibilityLabel="Close profile editor"
        />

        <View style={styles.sheet}>
          <View style={styles.header}>
            <Text variant="title">Edit profile</Text>
            <Pressable accessibilityRole="button" onPress={onClose} hitSlop={8}>
              <Text variant="heading" color={Colors.inkMuted}>
                ✕
              </Text>
            </Pressable>
          </View>

          <View style={styles.body}>
            <Field label="Name" value={name} onChangeText={setName} placeholder="Emma" />
            <Field
              label="Bio"
              value={bio}
              onChangeText={setBio}
              placeholder="Hosting cozy flower & mahjong nights around Philadelphia 🌸"
              multiline
              style={styles.multiline}
            />

            <Field
              label="Instagram (optional)"
              value={instagram}
              onChangeText={setInstagram}
              placeholder="@yourhandle"
              autoCapitalize="none"
              autoCorrect={false}
            />

            {error && (
              <Text variant="label" color={Colors.eyebrow}>
                {error}
              </Text>
            )}

            {busy ? (
              <ActivityIndicator color={Colors.ink} style={styles.spinner} />
            ) : (
              <Button label="Save" onPress={save} />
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
    gap: Spacing.lg,
  },
  multiline: {
    minHeight: 90,
    textAlignVertical: 'top',
  },
  spinner: {
    paddingVertical: Spacing.md,
  },
});
