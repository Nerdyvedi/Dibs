import { Image } from 'expo-image';
import { StyleSheet, Text as RNText, View } from 'react-native';

import { Border, Colors, Fonts, Radii } from '@/constants/theme';

type AvatarProps = {
  /** An uploaded portrait, which wins over both emoji and initial. */
  photoUrl?: string;
  /** Emoji stand-in, used for spaces and their owners. */
  emoji?: string;
  /** Falls back to a single initial on a mustard circle. */
  initial?: string;
  size?: number;
  tint?: string;
};

export function Avatar({ photoUrl, emoji, initial, size = 44, tint = Colors.surface }: AvatarProps) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: Radii.pill, backgroundColor: tint },
        photoUrl && styles.clipped,
      ]}>
      {photoUrl ? (
        <Image
          source={{ uri: photoUrl }}
          style={styles.photo}
          contentFit="cover"
          transition={150}
          accessibilityIgnoresInvertColors
        />
      ) : (
        <RNText
          style={
            emoji
              ? { fontSize: size * 0.45 }
              : { fontFamily: Fonts.display, fontSize: size * 0.42, color: Colors.ink }
          }>
          {emoji ?? initial ?? '?'}
        </RNText>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  photo: {
    width: '100%',
    height: '100%',
  },
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  clipped: {
    overflow: 'hidden',
  },
});
