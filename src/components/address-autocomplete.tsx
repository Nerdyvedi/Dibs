import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Field } from '@/components/ui/field';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import { resolvePhiladelphiaAddress, type ResolvedAddress } from '@/lib/address-search';
import { suggestLocalAddresses, type LocalSuggestion } from '@/lib/street-index';

type AddressAutocompleteProps = {
  value: string;
  onChangeText: (next: string) => void;
  /** Fired when the city confirms a pick: ZIP and pin arrive with it. */
  onResolved: (resolved: ResolvedAddress) => void;
};

/**
 * Type "4823 balt", pick the address, and the ZIP and the map pin fill
 * themselves in.
 *
 * Two services, for two different jobs. Photon is built for search-as-you-type
 * and provides the list. The City of Philadelphia's address register provides
 * the answer — Photon's ZIPs here are wrong often enough that trusting them
 * would have quietly mislabelled listings.
 *
 * Everything degrades to the plain field it used to be. Suggestions failing,
 * being throttled, or not containing the place are all survivable: the host
 * types the address and the ZIP themselves, as before.
 */
export function AddressAutocomplete({
  value,
  onChangeText,
  onResolved,
}: AddressAutocompleteProps) {
  const [suggestions, setSuggestions] = useState<LocalSuggestion[]>([]);
  const [resolving, setResolving] = useState(false);
  const [unknown, setUnknown] = useState(false);
  /**
   * The value this component itself last wrote into the field.
   *
   * A one-shot "just picked" flag was not enough: choosing a suggestion writes
   * the field twice — once with the label, then again with the city's tidied
   * version — and the flag was spent on the first write, so the second reopened
   * the dropdown on top of the address that had only just been chosen.
   * Remembering the value rather than the event survives both writes, and any
   * re-render in between.
   */
  const committed = useRef<string | null>(null);

  useEffect(() => {
    if (committed.current !== null && value === committed.current) return;
    committed.current = null;

    // No network, no debounce, no waiting. The street list is in the bundle,
    // so suggestions appear on the keystroke that earns them.
    setSuggestions(suggestLocalAddresses(value));
  }, [value]);

  async function pick(suggestion: LocalSuggestion) {
    committed.current = suggestion.label;
    setSuggestions([]);
    setUnknown(false);
    onChangeText(suggestion.label);

    // A street on its own is not an address yet — let them add the number
    // rather than asking the city about a place with no house on it.
    if (!/^\d/.test(suggestion.query)) return;

    setResolving(true);
    try {
      const resolved = await resolvePhiladelphiaAddress(suggestion.query);
      if (resolved) {
        committed.current = resolved.line1;
        onChangeText(resolved.line1);
        onResolved(resolved);
      } else {
        // Keep their text and say so, rather than pretending it is confirmed.
        setUnknown(true);
      }
    } finally {
      setResolving(false);
    }
  }

  return (
    <View style={styles.wrapper}>
      <Field
        label="Street address"
        value={value}
        onChangeText={(next) => {
          setUnknown(false);
          onChangeText(next);
        }}
        placeholder="Start typing — 2040 mark"
        autoComplete="street-address"
      />

      {resolving && (
        <View style={styles.status}>
          <ActivityIndicator color={Colors.ink} size="small" />
          <Text variant="caption">Checking with the city…</Text>
        </View>
      )}

      {suggestions.length > 0 && (
        <View style={styles.list}>
          {suggestions.map((suggestion) => (
            <Pressable
              key={suggestion.label}
              accessibilityRole="button"
              onPress={() => pick(suggestion)}
              style={({ pressed }) => [styles.row, pressed && styles.pressed]}>
              <Text variant="body">{suggestion.label}</Text>
            </Pressable>
          ))}
          <Text variant="caption" style={styles.credit}>
            Philadelphia streets
          </Text>
        </View>
      )}

      {unknown && (
        <Text variant="caption" color={Colors.accent}>
          The city doesn’t have that address on file. Check it, or just fill in the ZIP and pin
          below yourself.
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    gap: Spacing.sm,
  },
  status: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  list: {
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
  },
  row: {
    paddingVertical: Spacing.md,
    paddingHorizontal: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#E5DED4',
  },
  pressed: {
    backgroundColor: Colors.brandSoft,
  },
  credit: {
    paddingVertical: Spacing.xs,
    paddingHorizontal: Spacing.lg,
  },
});
