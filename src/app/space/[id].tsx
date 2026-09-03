import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { StyleSheet, Text as RNText, View } from 'react-native';

import { Avatar } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, FactTile } from '@/components/ui/card';
import { Badge } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import {
  Border,
  CategoryTints,
  Colors,
  Radii,
  Spacing,
  StatusTints,
  hardShadow,
} from '@/constants/theme';
import { CATEGORY_LABELS, FEE_EMOJI, feeLabel, getSpace } from '@/data/mock';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useFavourites } from '@/state/favourites';

export default function SpaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { isFavourite, toggleFavourite } = useFavourites();
  const isWide = useIsWide();

  const space = getSpace(id);

  if (!space) {
    return (
      <Screen contentStyle={styles.missing}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text variant="heading">That space is no longer listed.</Text>
      </Screen>
    );
  }

  const favourited = isFavourite(space.id);

  return (
    <Screen scroll edges={[]} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: space.name }} />

      <View style={isWide ? styles.columns : undefined}>
      <View style={isWide ? styles.mainColumn : undefined}>

      <View style={[styles.hero, { backgroundColor: CategoryTints[space.category] }]}>
        <RNText style={styles.heroEmoji}>{space.emoji}</RNText>
        <Badge
          label={CATEGORY_LABELS[space.category]}
          tint={Colors.brand}
          style={styles.heroBadge}
        />
      </View>

      <Text variant="display" style={styles.name}>
        {space.name}
      </Text>
      <Text variant="caption">
        📍 {space.neighbourhood}, {space.city}
      </Text>

      <View style={styles.badges}>
        <Badge label={`👥 Up to ${space.capacity}`} tint={StatusTints.approved} />
        <Badge
          label={`${FEE_EMOJI[space.fee.model]} ${feeLabel(space.fee)}`}
          tint={StatusTints[space.fee.model]}
        />
        <Badge label={`📅 ${space.availability}`} tint={StatusTints.flat} />
      </View>

      <Text variant="body" color={Colors.inkMuted} style={styles.description}>
        {space.description}
      </Text>

      <View style={styles.factGrid}>
        <View style={styles.factRow}>
          <FactTile label="Capacity" value={`${space.capacity} guests`} />
          <FactTile label="Fee" value={feeLabel(space.fee)} />
        </View>
        <View style={styles.factRow}>
          <FactTile label="Availability" value={space.availability} />
          <FactTile label="Type" value={CATEGORY_LABELS[space.category]} />
        </View>
      </View>

      <Text variant="eyebrow" color={Colors.inkFaint} style={styles.sectionLabel}>
        Great for
      </Text>
      <View style={styles.badges}>
        {space.greatFor.map((tag) => (
          <Badge key={tag} label={tag} tint={CategoryTints[space.category]} />
        ))}
      </View>

      </View>

      <View style={isWide ? styles.sideColumn : undefined}>
      <Card style={styles.ownerCard}>
        <Avatar emoji={space.owner.avatarEmoji} size={52} tint={Colors.brandSoft} />
        <Text variant="title" style={styles.ownerName}>
          {space.owner.name}
        </Text>
        <Text variant="caption">
          {space.owner.title} · {space.owner.joined}
        </Text>

        <Button
          label="✦ Request this space"
          style={styles.cta}
          onPress={() => router.push('/messages')}
        />
        <Button
          label={favourited ? '♥ Saved to favourites' : '♡ Save to favourites'}
          variant="secondary"
          style={styles.secondaryCta}
          onPress={() => toggleFavourite(space.id)}
        />

        <Text variant="eyebrow" color={Colors.inkFaint} style={styles.sectionLabel}>
          Owner’s vibe
        </Text>
        <View style={styles.badges}>
          {space.owner.vibes.map((vibe, index) => (
            <Badge
              key={vibe}
              label={vibe}
              tint={[Colors.brand, StatusTints.flat, StatusTints.approved][index % 3]}
            />
          ))}
        </View>
      </Card>
      </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  missing: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
  },
  hero: {
    height: 200,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    marginBottom: Spacing.lg,
    ...hardShadow(4),
  },
  heroEmoji: {
    fontSize: 68,
  },
  heroBadge: {
    position: 'absolute',
    left: Spacing.lg,
    bottom: Spacing.lg,
  },
  name: {
    marginBottom: Spacing.xs,
  },
  badges: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.md,
  },
  description: {
    marginTop: Spacing.lg,
  },
  factGrid: {
    gap: Spacing.md,
    marginTop: Spacing.lg,
  },
  factRow: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  sectionLabel: {
    marginTop: Spacing.xl,
  },
  columns: {
    flexDirection: 'row',
    gap: Spacing.xl,
    alignItems: 'flex-start',
  },
  mainColumn: {
    flex: 2,
  },
  sideColumn: {
    flex: 1,
    minWidth: 280,
  },
  ownerCard: {
    marginTop: Spacing.xl,
    marginBottom: Spacing.xxl,
  },
  ownerName: {
    marginTop: Spacing.md,
  },
  cta: {
    marginTop: Spacing.lg,
  },
  secondaryCta: {
    marginTop: Spacing.md,
  },
});
