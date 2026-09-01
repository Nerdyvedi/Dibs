import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';

import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';

import { Text } from './text';

type ButtonProps = {
  label: string;
  onPress?: () => void;
  /** `primary` is the coral CTA; `secondary` is the outlined white button. */
  variant?: 'primary' | 'secondary';
  style?: StyleProp<ViewStyle>;
};

export function Button({ label, onPress, variant = 'primary', style }: ButtonProps) {
  const isPrimary = variant === 'primary';

  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        isPrimary ? styles.primary : styles.secondary,
        hardShadow(3) as ViewStyle,
        pressed && styles.pressed,
        style,
      ]}>
      <Text variant="heading" color={isPrimary ? Colors.surface : Colors.ink}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.xl,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  primary: {
    backgroundColor: Colors.accent,
  },
  secondary: {
    backgroundColor: Colors.surface,
  },
  pressed: {
    transform: [{ translateX: 2 }, { translateY: 2 }],
    boxShadow: `1px 1px 0px ${Colors.ink}`,
  },
});
