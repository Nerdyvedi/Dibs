import { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';

/**
 * The first thing a visitor reads: what Dibs is for, where, and one search.
 * No location picker — the market is Philadelphia — and nothing else to do
 * before the venues, which start right below.
 */
export function DiscoveryHero({
  value,
  onChangeText,
  onSubmit,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
}) {
  const { width, isPhone, isTabletOrPhone } = useDiscoveryLayout();

  // Desktop: clamp(34px, 4.1vw, 56px). Tablet: 40px. Phone: clamp(29px, 7.8vw, 38px).
  const titleSize = isPhone
    ? clamp(29, width * 0.078, 38)
    : isTabletOrPhone
      ? 40
      : clamp(34, width * 0.041, 56);

  return (
    <View
      style={[
        styles.hero,
        isTabletOrPhone && styles.heroTablet,
        isPhone && styles.heroPhone,
      ]}>
      <View style={[styles.inner, isPhone && styles.innerPhone]}>
        <Text
          role="heading"
          aria-level={1}
          style={[
            styles.title,
            {
              fontSize: titleSize,
              lineHeight: Math.round(titleSize * 1.1),
              letterSpacing: -titleSize * 0.05,
            },
            isPhone && styles.titlePhone,
          ]}>
          Find a venue for your next event<Text style={styles.period}>.</Text>
        </Text>
        <Text
          style={[
            styles.copy,
            isTabletOrPhone && styles.copyTablet,
            isPhone && styles.copyPhone,
          ]}>
          Discover restaurants, cafés, bars and private event spaces in Philadelphia. Find a place
          you love and contact the venue to plan your event.
        </Text>
        <SearchForm
          value={value}
          onChangeText={onChangeText}
          onSubmit={onSubmit}
          compact={isPhone}
          // On the narrowest phones the placeholder needs the icon's room to
          // be read in full; the Search button still says what the field does.
          showIcon={width >= 380}
        />
      </View>
    </View>
  );
}

function SearchForm({
  value,
  onChangeText,
  onSubmit,
  compact,
  showIcon,
}: {
  value: string;
  onChangeText: (text: string) => void;
  onSubmit: () => void;
  compact: boolean;
  showIcon: boolean;
}) {
  const [focused, setFocused] = useState(false);

  return (
    <View
      accessibilityRole="search"
      style={[styles.form, compact && styles.formCompact, focused && styles.formFocused]}>
      {showIcon ? <SearchIcon small={compact} /> : null}
      <TextInput
        value={value}
        onChangeText={onChangeText}
        onSubmitEditing={onSubmit}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        placeholder="Try “birthday party” or “meeting”"
        placeholderTextColor="#8a8780"
        accessibilityLabel="Search by venue name or event type"
        returnKeyType="search"
        enterKeyHint="search"
        autoCorrect={false}
        autoCapitalize="none"
        autoComplete="off"
        style={[styles.input, compact && styles.inputCompact]}
      />
      <Pressable
        accessibilityRole="button"
        onPress={onSubmit}
        style={({ pressed }) => [
          styles.button,
          compact && styles.buttonCompact,
          pressed && styles.buttonPressed,
        ]}>
        <Text style={[styles.buttonText, compact && styles.buttonTextCompact]}>Search</Text>
      </Pressable>
    </View>
  );
}

/** A magnifying glass, drawn: a ring and a handle. */
function SearchIcon({ small }: { small: boolean }) {
  const size = small ? 14 : 17;
  return (
    <View aria-hidden style={{ width: size + 4, height: size + 4 }}>
      <View
        style={[styles.lens, { width: size, height: size, borderRadius: size / 2 }]}
      />
      <View style={[styles.handle, { top: size - 1, left: size - 3 }]} />
    </View>
  );
}

function clamp(min: number, value: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const styles = StyleSheet.create({
  hero: {
    backgroundColor: D.hero,
    borderRadius: 18,
    paddingTop: 43,
    paddingBottom: 37,
    paddingHorizontal: 30,
    marginBottom: 37,
  },
  heroTablet: {
    paddingTop: 34,
    paddingBottom: 28,
    paddingHorizontal: 20,
    marginBottom: 30,
  },
  heroPhone: {
    paddingTop: 26,
    paddingBottom: 21,
    paddingHorizontal: 12,
    borderRadius: 14,
    marginBottom: 26,
  },
  inner: {
    width: '100%',
    maxWidth: 1000,
    alignSelf: 'center',
    alignItems: 'center',
  },
  innerPhone: {
    alignItems: 'stretch',
  },
  title: {
    fontFamily: DFonts.bold,
    color: D.ink,
    textAlign: 'center',
  },
  titlePhone: {
    textAlign: 'left',
    maxWidth: 350,
  },
  period: {
    color: D.coral,
  },
  copy: {
    fontFamily: DFonts.regular,
    fontSize: 17,
    lineHeight: 25.5,
    color: D.warmMuted,
    textAlign: 'center',
    maxWidth: 680,
    marginTop: 14,
    marginBottom: 25,
  },
  copyTablet: {
    fontSize: 16,
    lineHeight: 24,
    marginTop: 11,
    marginBottom: 22,
  },
  copyPhone: {
    fontSize: 14,
    lineHeight: 21,
    textAlign: 'left',
    marginTop: 12,
    marginBottom: 18,
  },
  form: {
    width: '100%',
    maxWidth: 590,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    backgroundColor: '#fff',
    borderWidth: 1,
    borderColor: '#dfddda',
    borderRadius: 12,
    paddingTop: 7,
    paddingBottom: 7,
    paddingRight: 7,
    paddingLeft: 17,
    boxShadow: '0px 3px 12px rgba(48, 32, 17, 0.035)',
  },
  formCompact: {
    gap: 8,
    padding: 5,
    paddingLeft: 10,
  },
  formFocused: {
    outlineWidth: 2,
    outlineStyle: 'solid',
    outlineColor: D.ink,
    outlineOffset: 2,
  },
  input: {
    flex: 1,
    minWidth: 0,
    paddingVertical: 10,
    fontFamily: DFonts.regular,
    fontSize: 15,
    color: D.ink,
    // The form draws the focus ring, so the field itself does not.
    outlineStyle: 'none',
  } as object,
  inputCompact: {
    fontSize: 13,
  },
  button: {
    minHeight: 44,
    paddingVertical: 12,
    paddingHorizontal: 23,
    borderRadius: 8,
    backgroundColor: D.coralButton,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonCompact: {
    paddingVertical: 9,
    paddingHorizontal: 11,
  },
  buttonPressed: {
    backgroundColor: '#ff796d',
  },
  buttonText: {
    fontFamily: DFonts.bold,
    fontSize: 15,
    lineHeight: 20,
    color: D.ink,
  },
  buttonTextCompact: {
    fontSize: 13,
  },
  lens: {
    borderWidth: 2,
    borderColor: '#73706b',
  },
  handle: {
    position: 'absolute',
    width: 7,
    height: 2,
    borderRadius: 1,
    backgroundColor: '#73706b',
    transform: [{ rotate: '45deg' }],
  },
});
