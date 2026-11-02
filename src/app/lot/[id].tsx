import { useLocalSearchParams } from 'expo-router';
import { ActivityIndicator, StyleSheet, Text as RNText, View } from 'react-native';

import { ArtfulLot } from '@/components/artful-lot';
import { Art, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { findDemoLot } from '@/data/demo-lots';
import { useLot } from '@/hooks/use-lots';

export default function LotScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  // An example lot never existed in Firestore, so resolve it before
  // subscribing — otherwise opening one shows "this isn't here any more",
  // which is a confusing thing to say about a card the page just drew.
  const demo = findDemoLot(id);
  const { data: lot, loading, error } = useLot(demo ? undefined : id);

  if (demo) return <ArtfulLot lot={demo} />;

  if (loading) {
    return (
      <View style={styles.centred}>
        <ActivityIndicator color={Art.ink} />
      </View>
    );
  }

  if (!lot) {
    return (
      <View style={styles.centred}>
        <RNText style={styles.message}>{error ?? 'This lot isn’t here any more.'}</RNText>
      </View>
    );
  }

  return <ArtfulLot lot={lot} />;
}

const styles = StyleSheet.create({
  centred: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: ArtSpacing.xl,
    backgroundColor: Art.background,
  },
  message: {
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Art.inkMuted,
    textAlign: 'center',
  },
});
