import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';

import { Border, Colors, Fonts, Radii, Spacing } from '@/constants/theme';

import { Text } from './text';

type FieldProps = TextInputProps & {
  label: string;
};

/** Labelled text input in the outlined house style. */
export function Field({ label, style, ...rest }: FieldProps) {
  return (
    <View style={styles.wrapper}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <TextInput
        placeholderTextColor={Colors.inkFaint}
        style={[styles.input, style]}
        {...rest}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.xs,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    fontFamily: Fonts.body,
    fontSize: 16,
    color: Colors.ink,
  },
});
