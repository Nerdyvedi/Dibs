import { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native';

import { Field } from '@/components/ui/field';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing } from '@/constants/theme';
import {
  resolvePhiladelphiaAddress,
  suggestAddresses,
  type AddressSuggestion,
  type ResolvedAddress,
} from '@/lib/address-search';

/** How long to wait after the last keystroke before asking anyone. */
const DEBOUNCE_MS = 350;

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
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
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

    if (value.trim().length < 4) {
      setSuggestions([]);
      return;
    }

    // Debounced and cancellable: Photon asks callers to be fair, and a
    // request per keystroke is neither fair nor useful — the answer to a
    // half-typed street is thrown away the moment the next letter lands.
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        setSuggestions(await suggestAddresses(value, controller.signal));
      } catch {
        // Throttled, offline, or cancelled — the field still works.
        setSuggestions([]);
      } finally {
        setSearching(false);
      }
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value]);

  async function pick(suggestion: AddressSuggestion) {
    committed.current = suggestion.label;
    setSuggestions([]);
    setUnknown(false);
    onChangeText(suggestion.label);

    setResolving(true);
    try {
      const resolved = await resolvePhiladelphiaAddress(suggestion.label);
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
        placeholder="Start typing — 4823 balt"
        autoComplete="street-address"
      />

      {(searching || resolving) && (
        <View style={styles.status}>
          <ActivityIndicator color={Colors.ink} size="small" />
          <Text variant="caption">{resolving ? 'Checking with the city…' : 'Looking…'}</Text>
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
            Suggestions from OpenStreetMap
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
