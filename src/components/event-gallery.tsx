import { Image } from 'expo-image';
import { useState } from 'react';
import { ActivityIndicator, Alert, Platform, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { pickPhotosFromLibrary, uploadEventPhoto } from '@/lib/photos';
import { addEventPhoto, removeEventPhoto } from '@/lib/users';

type EventGalleryProps = {
  uid: string;
  photos: string[];
  /** Only the owner of the profile gets add and remove controls. */
  editable?: boolean;
};

/**
 * Photos of events this person has run. For a host deciding whether to hand
 * over their space for an evening, this is the most convincing thing on a
 * profile — a description says what someone intends, a photo shows what their
 * nights have actually looked like.
 */
export function EventGallery({ uid, photos, editable = false }: EventGalleryProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function add() {
    setError(null);
    try {
      const picked = await pickPhotosFromLibrary();
      if (picked.length === 0) return;

      setBusy(true);
      for (const photo of picked) {
        const url = await uploadEventPhoto(uid, photo.uri);
        await addEventPhoto(uid, url);
      }
    } catch (addError) {
      setError(addError instanceof Error ? addError.message : 'Couldn’t add that photo.');
    } finally {
      setBusy(false);
    }
  }

  function confirmRemove(url: string) {
    // Alert has no web implementation in React Native, so fall back to the
    // browser's own confirm rather than silently doing nothing.
    if (Platform.OS === 'web') {
      // eslint-disable-next-line no-alert
      if (window.confirm('Remove this photo from your profile?')) {
        removeEventPhoto(uid, url);
      }
      return;
    }

    Alert.alert('Remove photo?', 'It will no longer show on your profile.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Remove', style: 'destructive', onPress: () => removeEventPhoto(uid, url) },
    ]);
  }

  if (photos.length === 0 && !editable) {
    return (
      <Text variant="caption" color={Colors.inkFaint}>
        No event photos yet.
      </Text>
    );
  }

  return (
    <View style={styles.wrapper}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.strip}>
        {photos.map((url) => (
          <View key={url} style={styles.frame}>
            <Image source={{ uri: url }} style={styles.photo} contentFit="cover" transition={150} />
            {editable && (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Remove photo"
                onPress={() => confirmRemove(url)}
                hitSlop={6}
                style={styles.remove}>
                <Text variant="label" color={Colors.surface}>
                  ✕
                </Text>
              </Pressable>
            )}
          </View>
        ))}

        {editable && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add an event photo"
            onPress={add}
            disabled={busy}
            style={({ pressed }) => [styles.frame, styles.addTile, pressed && styles.pressed]}>
            {busy ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <>
                <Text variant="heading">＋</Text>
                <Text variant="caption">Add photos</Text>
              </>
            )}
          </Pressable>
        )}
      </ScrollView>

      {error && (
        <Text variant="label" color={Colors.eyebrow} style={styles.error}>
          {error}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  strip: {
    gap: Spacing.md,
    paddingRight: Spacing.lg,
  },
  frame: {
    width: 150,
    height: 112,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  photo: {
    width: '100%',
    height: '100%',
  },
  addTile: {
    alignItems: 'center',
    justifyContent: 'center',
    gap: Spacing.xs,
    backgroundColor: Colors.brandSoft,
  },
  pressed: {
    opacity: 0.75,
  },
  remove: {
    position: 'absolute',
    top: Spacing.xs,
    right: Spacing.xs,
    width: 24,
    height: 24,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: 'rgba(28, 25, 23, 0.75)',
  },
  error: {
    paddingTop: Spacing.xs,
  },
});
