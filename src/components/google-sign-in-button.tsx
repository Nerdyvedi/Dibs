import { Pressable, StyleSheet, Text as RNText, View } from 'react-native';

import { Fonts, Radii } from '@/constants/theme';

/**
 * Google's own button, built to their spec rather than to ours.
 *
 * Every other button in this app is a coral pill with a hard ink shadow. This
 * one is not, and deliberately: the branding guidelines forbid putting the
 * colour "G" on a coloured background, and compliance is checked during OAuth
 * app verification. The approved themes are Light, Dark and Neutral; this is
 * Light, with the exact values they publish.
 *
 * Looking like every other sign-in button on the web is also the point. People
 * recognise this button without reading it.
 *
 *   https://developers.google.com/identity/branding-guidelines
 */

/** Straight from the guidelines, so they are checkable against the source. */
const GOOGLE = {
  fill: '#FFFFFF',
  stroke: '#747775',
  text: '#1F1F1F',
} as const;

type GoogleSignInButtonProps = {
  label?: string;
  onPress: () => void;
};

export function GoogleSignInButton({
  // "Sign in with Google", "Sign up with Google" and "Continue with Google"
  // are the three wordings the guidelines endorse.
  label = 'Continue with Google',
  onPress,
}: GoogleSignInButtonProps) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}>
      <View style={styles.row}>
        {/*
          The "G" belongs here. It has to be Google's own artwork — the mark is
          trademarked, its colours are fixed, and the guidelines forbid
          recolouring or redrawing it, so there is no honest way to approximate
          one. Until the asset is in the repo the button is text-only, which is
          allowed: the rules govern how the mark is used, not whether.
        */}
        <RNText style={styles.label}>{label}</RNText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: Radii.pill,
    // 1px inside stroke, not our usual 2px ink outline.
    borderWidth: 1,
    borderColor: GOOGLE.stroke,
    backgroundColor: GOOGLE.fill,
  },
  pressed: {
    opacity: 0.75,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  label: {
    // Google Sans Medium is specified; we do not ship it, and adding a font
    // for one button is a worse trade than a near-identical grotesque.
    fontFamily: Fonts.bodyMedium,
    fontSize: 14,
    lineHeight: 20,
    color: GOOGLE.text,
  },
});
