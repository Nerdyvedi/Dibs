import { Stack } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { AddressAutocomplete } from '@/components/address-autocomplete';
import { PinMap } from '@/components/pin-map';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import type { LatLng } from '@/lib/geocode';

/**
 * TEMPORARY. A harness for the address step, outside the sign-in wall.
 *
 * The step it belongs to sits behind "Get started", so nobody without an
 * account can look at it — which is why two rounds of fixes to this component
 * were reasoned about rather than observed. This route renders the same
 * component with nothing else on the page, and prints what it emits.
 *
 * Delete once the address step behaves.
 */
export default function AddressCheckScreen() {
  const [line1, setLine1] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [events, setEvents] = useState<string[]>([]);

  function log(entry: string) {
    setEvents((current) => [`${new Date().toISOString().slice(11, 19)}  ${entry}`, ...current]);
  }

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Address check' }} />

      <Text variant="display">Address check</Text>
      <Text variant="caption" style={styles.gap}>
        Temporary harness for the address step. Not linked from anywhere.
      </Text>

      <Card style={styles.card}>
        <AddressAutocomplete
          value={line1}
          onChangeText={(next) => {
            setLine1(next);
            log(`typed: ${JSON.stringify(next)}`);
          }}
          onResolved={(resolved) => {
            setPostalCode(resolved.postalCode);
            setPin(resolved.pin);
            log(
              `resolved: ${resolved.line1} | zip ${resolved.postalCode || '—'} | ` +
                (resolved.pin ? `${resolved.pin.lat.toFixed(5)},${resolved.pin.lng.toFixed(5)}` : 'no pin'),
            );
          }}
        />
      </Card>

      <Card style={styles.card}>
        <Text variant="eyebrow" color={Colors.inkFaint}>
          State
        </Text>
        <Text variant="body">line1: {line1 || '—'}</Text>
        <Text variant="body">zip: {postalCode || '—'}</Text>
        <Text variant="body">
          pin: {pin ? `${pin.lat.toFixed(5)}, ${pin.lng.toFixed(5)}` : '—'}
        </Text>
      </Card>

      <View style={styles.mapFrame}>
        <PinMap value={pin} onChange={setPin} />
      </View>

      <Card style={styles.card}>
        <Text variant="eyebrow" color={Colors.inkFaint}>
          Events
        </Text>
        {events.length === 0 ? (
          <Text variant="caption">Nothing yet.</Text>
        ) : (
          events.slice(0, 12).map((entry) => (
            <Text key={entry} variant="caption">
              {entry}
            </Text>
          ))
        )}
      </Card>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg },
  gap: { marginTop: Spacing.xs },
  card: { marginTop: Spacing.lg, gap: Spacing.xs },
  mapFrame: {
    marginTop: Spacing.lg,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
  },
});
