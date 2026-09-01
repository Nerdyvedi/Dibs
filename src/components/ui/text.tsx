import { StyleSheet, Text as RNText, type TextProps } from 'react-native';

import { Colors, Fonts } from '@/constants/theme';

export type TextVariant =
  | 'display'
  | 'title'
  | 'spaceName'
  | 'heading'
  | 'body'
  | 'bodyStrong'
  | 'label'
  | 'caption'
  | 'eyebrow';

export type AppTextProps = TextProps & {
  variant?: TextVariant;
  /** Any value from `Colors`; defaults to the variant's own colour. */
  color?: string;
};

export function Text({ variant = 'body', color, style, ...rest }: AppTextProps) {
  return <RNText style={[styles[variant], color ? { color } : null, style]} {...rest} />;
}

const styles = StyleSheet.create({
  display: {
    fontFamily: Fonts.display,
    fontSize: 32,
    lineHeight: 38,
    color: Colors.ink,
  },
  title: {
    fontFamily: Fonts.display,
    fontSize: 24,
    lineHeight: 30,
    color: Colors.ink,
  },
  spaceName: {
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    lineHeight: 25,
    color: Colors.ink,
  },
  heading: {
    fontFamily: Fonts.bodyBold,
    fontSize: 17,
    lineHeight: 23,
    color: Colors.ink,
  },
  body: {
    fontFamily: Fonts.body,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.ink,
  },
  bodyStrong: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 15,
    lineHeight: 22,
    color: Colors.ink,
  },
  label: {
    fontFamily: Fonts.bodySemiBold,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.ink,
  },
  caption: {
    fontFamily: Fonts.body,
    fontSize: 13,
    lineHeight: 18,
    color: Colors.inkMuted,
  },
  eyebrow: {
    fontFamily: Fonts.bodyBold,
    fontSize: 11,
    lineHeight: 15,
    letterSpacing: 1.1,
    textTransform: 'uppercase',
    color: Colors.eyebrow,
  },
});
