import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View, type TextInputProps } from 'react-native';

import { D, DFonts } from '@/constants/discovery';

/**
 * The pieces the Add a space steps are built from, in the discovery look:
 * white, Inter, near-black type, one coral accent. Every field says whether
 * it is required or optional in its label, never by colour alone.
 */

export const ERROR = '#a8322a';

export function StepHeading({ title, lead }: { title: string; lead?: string }) {
  return (
    <View style={styles.stepHeading}>
      <Text role="heading" aria-level={1} style={styles.stepTitle}>
        {title}
      </Text>
      {lead ? <Text style={styles.stepLead}>{lead}</Text> : null}
    </View>
  );
}

export function Section({ title, hint, children }: { title: string; hint?: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text role="heading" aria-level={2} style={styles.sectionTitle}>
        {title}
      </Text>
      {hint ? <Text style={styles.hint}>{hint}</Text> : null}
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

export function FormField({
  id,
  label,
  optional = false,
  hint,
  error,
  children,
}: {
  id: string;
  label: string;
  optional?: boolean;
  hint?: string;
  error?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.field}>
      <Text nativeID={`${id}-label`} style={styles.label}>
        {label}
        <Text style={optional ? styles.optional : styles.required}>
          {optional ? '  Optional' : '  Required'}
        </Text>
      </Text>
      {children}
      {error ? (
        <Text role="alert" style={styles.error}>
          {error}
        </Text>
      ) : hint ? (
        <Text style={styles.hint}>{hint}</Text>
      ) : null}
    </View>
  );
}

export function TextBox({
  id,
  label,
  error,
  tall,
  style,
  ...props
}: TextInputProps & { id: string; label: string; error?: string; tall?: boolean }) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      aria-labelledby={`${id}-label`}
      accessibilityLabel={label}
      aria-invalid={Boolean(error)}
      placeholderTextColor="#9a9a9a"
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      style={[
        styles.input,
        props.multiline && styles.inputMultiline,
        tall && styles.inputTall,
        focused && styles.inputFocused,
        error ? styles.inputError : null,
        style,
      ]}
      {...props}
    />
  );
}

/** Buttons that toggle: several at once, or one (`single`), each labelled by its text. */
export function Chips({
  label,
  options,
  selected,
  onToggle,
  single = false,
}: {
  label: string;
  options: readonly { key: string; label: string }[];
  selected: readonly string[];
  onToggle: (key: string) => void;
  single?: boolean;
}) {
  return (
    <View role={single ? 'radiogroup' : 'group'} aria-label={label} style={styles.chips}>
      {options.map((option) => {
        const on = selected.includes(option.key);
        return (
          <Chip
            key={option.key}
            label={option.label}
            on={on}
            single={single}
            onPress={() => onToggle(option.key)}
          />
        );
      })}
    </View>
  );
}

function Chip({
  label,
  on,
  single,
  onPress,
}: {
  label: string;
  on: boolean;
  single: boolean;
  onPress: () => void;
}) {
  const [hovered, setHovered] = useState(false);
  return (
    <Pressable
      role={single ? 'radio' : 'checkbox'}
      accessibilityRole={single ? 'radio' : 'checkbox'}
      accessibilityState={single ? { selected: on } : { checked: on }}
      aria-checked={on}
      onPress={onPress}
      onHoverIn={() => setHovered(true)}
      onHoverOut={() => setHovered(false)}
      style={[styles.chip, hovered && !on && styles.chipHover, on && styles.chipOn]}>
      {!single ? <Text style={[styles.tick, on && styles.tickOn]}>{on ? '✓' : '+'}</Text> : null}
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  stepHeading: {
    marginBottom: 8,
  },
  stepTitle: {
    fontFamily: DFonts.bold,
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.2,
    color: D.ink,
  },
  stepLead: {
    marginTop: 8,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 24,
    color: D.muted,
  },
  section: {
    marginTop: 28,
  },
  sectionTitle: {
    fontFamily: DFonts.bold,
    fontSize: 18,
    lineHeight: 24,
    letterSpacing: -0.3,
    color: D.ink,
  },
  sectionBody: {
    marginTop: 10,
  },
  field: {
    marginTop: 18,
  },
  label: {
    marginBottom: 7,
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  required: {
    fontFamily: DFonts.medium,
    fontSize: 12,
    color: D.favBadgeInk,
  },
  optional: {
    fontFamily: DFonts.medium,
    fontSize: 12,
    color: D.muted,
  },
  input: {
    minHeight: 48,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 9,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 22,
    color: D.ink,
  },
  inputFocused: {
    borderColor: D.ink,
  },
  inputMultiline: {
    minHeight: 96,
    textAlignVertical: 'top',
  },
  inputTall: {
    minHeight: 168,
  },
  inputError: {
    borderColor: ERROR,
  },
  hint: {
    marginTop: 6,
    fontFamily: DFonts.regular,
    fontSize: 13,
    lineHeight: 19,
    color: D.muted,
  },
  error: {
    marginTop: 6,
    fontFamily: DFonts.medium,
    fontSize: 13,
    lineHeight: 19,
    color: ERROR,
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    minHeight: 42,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
  },
  chipHover: {
    borderColor: D.ink,
  },
  chipOn: {
    borderColor: D.ink,
    backgroundColor: D.ink,
  },
  tick: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 18,
    color: D.muted,
  },
  tickOn: {
    color: '#fff',
  },
  chipText: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 18,
    color: D.ink,
  },
  chipTextOn: {
    color: '#fff',
  },
});
