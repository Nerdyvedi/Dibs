import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';

import { D, DFonts } from '@/constants/discovery';

type ButtonProps = {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary' | 'danger';
  disabled?: boolean;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
};

/**
 * The discovery screens' one button shape: ink fill, or white with an ink
 * rule; red only for something that cannot be undone.
 */
export function DButton({
  label,
  onPress,
  variant = 'primary',
  disabled,
  accessibilityLabel,
  style,
}: ButtonProps) {
  const primary = variant === 'primary';
  const danger = variant === 'danger';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        buttonStyles.base,
        primary ? buttonStyles.primary : danger ? buttonStyles.danger : buttonStyles.secondary,
        pressed &&
          (primary
            ? buttonStyles.primaryPressed
            : danger
              ? buttonStyles.dangerPressed
              : buttonStyles.secondaryPressed),
        disabled && buttonStyles.disabled,
        style,
      ]}>
      <Text style={[buttonStyles.label, (primary || danger) && buttonStyles.labelPrimary]}>{label}</Text>
    </Pressable>
  );
}

export const buttonStyles = StyleSheet.create({
  base: {
    minHeight: 46,
    borderRadius: 9,
    paddingVertical: 12,
    paddingHorizontal: 20,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: D.ink,
  },
  primary: {
    backgroundColor: D.ink,
  },
  primaryPressed: {
    backgroundColor: '#343434',
  },
  secondary: {
    backgroundColor: '#fff',
  },
  secondaryPressed: {
    backgroundColor: D.soft,
  },
  /** Only for destructive actions, such as deleting an account. */
  danger: {
    backgroundColor: '#b3261e',
    borderColor: '#b3261e',
  },
  dangerPressed: {
    backgroundColor: '#8f1f19',
  },
  disabled: {
    opacity: 0.6,
  },
  label: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
    textAlign: 'center',
  },
  labelPrimary: {
    color: '#fff',
  },
});
