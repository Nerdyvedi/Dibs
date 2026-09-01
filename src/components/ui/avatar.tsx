import { StyleSheet, Text as RNText, View } from 'react-native';

import { Border, Colors, Fonts, Radii } from '@/constants/theme';

type AvatarProps = {
  /** Emoji stand-in until profile photo upload lands. */
  emoji?: string;
  /** Falls back to a single initial on a mustard circle. */
  initial?: string;
  size?: number;
  tint?: string;
};

export function Avatar({ emoji, initial, size = 44, tint = Colors.surface }: AvatarProps) {
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: Radii.pill, backgroundColor: tint },
      ]}>
      <RNText
        style={
          emoji
            ? { fontSize: size * 0.45 }
            : { fontFamily: Fonts.display, fontSize: size * 0.42, color: Colors.ink }
        }>
        {emoji ?? initial ?? '?'}
      </RNText>
    </View>
  );
}

const styles = StyleSheet.create({
  avatar: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: Border.width,
    borderColor: Border.color,
  },
});
