import { Stack, useLocalSearchParams, useRouter } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { PhotoLightbox } from '@/components/photo-lightbox';
import { SpaceImage } from '@/components/space-image';
import { DatePicker, toISODate } from '@/components/ui/date-picker';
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
import {
  CATEGORY_LABELS,
  EXCLUSIVITY_BLURBS,
  EXCLUSIVITY_EMOJI,
  EXCLUSIVITY_LABELS,
  FEE_EMOJI,
  feeLabel,
} from '@/data/mock';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useRequireAuth } from '@/hooks/use-require-auth';
import { formatAvailability } from '@/lib/availability';
import { useSpace } from '@/hooks/use-spaces';
import { useAuth } from '@/state/auth';
import { useFavourites } from '@/state/favourites';

export default function SpaceDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const { isFavourite, toggleFavourite } = useFavourites();
  const isWide = useIsWide();
  const [lightbox, setLightbox] = useState<number | null>(null);
  const requireAuth = useRequireAuth();

  const { data: space, loading, error } = useSpace(id);

  if (loading) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Space' }} />
        <ActivityIndicator color={Colors.ink} />
      </Screen>
    );
  }

  if (error || !space) {
    return (
      <Screen contentStyle={styles.centered}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text variant="heading">{error ?? 'That space is no longer listed.'}</Text>
      </Screen>
    );
  }

  const favourited = isFavourite(space.id);
  const isMine = user?.uid === space.ownerId;

  return (
    <Screen scroll edges={[]} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: space.name }} />
      <PageNav />

      <View style={isWide ? styles.columns : undefined}>
        <View style={isWide ? styles.mainColumn : undefined}>
          <Pressable
            accessibilityRole={space.photos.length > 0 ? 'button' : 'none'}
            accessibilityLabel="View photo full size"
            disabled={space.photos.length === 0}
            onPress={() => setLightbox(0)}
            style={styles.hero}>
            <SpaceImage
              photoUrl={space.photos[0]}
              emoji={space.emoji}
              category={space.category}
              height={200}
              emojiSize={68}
            />
            <Badge
              label={CATEGORY_LABELS[space.category]}
              tint={Colors.brand}
              style={styles.heroBadge}
            />
          </Pressable>

          {space.photos.length > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.gallery}>
              {space.photos.slice(1).map((url, index) => (
                <Pressable
                  key={url}
                  accessibilityRole="button"
                  accessibilityLabel="View photo full size"
                  onPress={() => setLightbox(index + 1)}
                  style={styles.galleryItem}>
                  <SpaceImage
                    photoUrl={url}
                    emoji={space.emoji}
                    category={space.category}
                    height={96}
                  />
                </Pressable>
              ))}
            </ScrollView>
          )}

          <Text variant="display" style={styles.name}>
            {space.name}
          </Text>
          <Text variant="caption">
            📍 {space.neighbourhood}, {space.city}
          </Text>

          <View style={styles.badges}>
            {/* First, because it is the thing most likely to make an event the
                wrong fit — ahead of price or capacity. */}
            {space.exclusivity && (
              <Badge
                label={`${EXCLUSIVITY_EMOJI[space.exclusivity]} ${EXCLUSIVITY_LABELS[space.exclusivity]}`}
                tint={CategoryTints[space.category]}
              />
            )}
            <Badge label={`👥 Up to ${space.capacity}`} tint={StatusTints.approved} />
            <Badge
              label={`${FEE_EMOJI[space.fee.model]} ${feeLabel(space.fee)}`}
              tint={StatusTints[space.fee.model]}
            />
            <Badge
              label={`📅 ${formatAvailability(space.availability)}`}
              tint={StatusTints.flat}
            />
          </View>

          {space.exclusivity && (
            <Text variant="body" color={Colors.inkMuted} style={styles.description}>
              {EXCLUSIVITY_BLURBS[space.exclusivity]}
            </Text>
          )}

          <Text variant="body" color={Colors.inkMuted} style={styles.description}>
            {space.description}
          </Text>

          <View style={styles.factGrid}>
            <View style={styles.factRow}>
              <FactTile label="Capacity" value={`${space.capacity} guests`} />
              <FactTile label="Fee" value={feeLabel(space.fee)} />
            </View>
            <View style={styles.factRow}>
              <FactTile label="Availability" value={formatAvailability(space.availability)} />
              <FactTile
                label="Type"
                value={space.categories.map((value) => CATEGORY_LABELS[value]).join(', ')}
              />
            </View>
          </View>

          <Text variant="eyebrow" color={Colors.inkFaint} style={styles.sectionLabel}>
            When it’s free
          </Text>
          <Text variant="caption" style={styles.calendarHint}>
            {isMine
              ? 'Dates already booked are struck through.'
              : 'Pick a free date to start a request.'}
          </Text>
          <DatePicker
            value={null}
            allowedDays={space.availability.days}
            bookedDates={space.bookedDates}
            onChange={(picked) =>
              isMine
                ? undefined
                : requireAuth(
                    () => router.push(`/request/${space.id}?date=${toISODate(picked)}`),
                    `/space/${space.id}`,
                  )
            }
          />

          {space.greatFor.length > 0 && (
            <>
              <Text variant="eyebrow" color={Colors.inkFaint} style={styles.sectionLabel}>
                Great for
              </Text>
              <View style={styles.badges}>
                {space.greatFor.map((tag) => (
                  <Badge key={tag} label={tag} tint={CategoryTints[space.category]} />
                ))}
              </View>
            </>
          )}
        </View>

        <View style={isWide ? styles.sideColumn : undefined}>
          <Card style={styles.ownerCard}>
            <Avatar emoji={space.owner.avatarEmoji} size={52} tint={Colors.brandSoft} />
            <Text variant="title" style={styles.ownerName}>
              {space.owner.name}
            </Text>
            <Text variant="caption">
              {space.owner.title}
              {space.owner.joined ? ` · ${space.owner.joined}` : ''}
            </Text>

            {isMine ? (
              <Button
                label="✎ Edit this listing"
                variant="secondary"
                style={styles.cta}
                onPress={() => router.push(`/host/listing/${space.id}`)}
              />
            ) : (
              <Button
                label="✦ Request this space"
                style={styles.cta}
                onPress={() =>
                  requireAuth(() => router.push(`/request/${space.id}`), `/space/${space.id}`)
                }
              />
            )}

            <Button
              label={favourited ? '♥ Saved to favourites' : '♡ Save to favourites'}
              variant="secondary"
              style={styles.secondaryCta}
              onPress={() => requireAuth(() => toggleFavourite(space.id), `/space/${space.id}`)}
            />

            {space.owner.vibes.length > 0 && (
              <>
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
              </>
            )}
          </Card>
        </View>
      </View>
      <PhotoLightbox photos={space.photos} index={lightbox} onChange={setLightbox} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  centered: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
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
  hero: {
    height: 200,
    overflow: 'hidden',
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    marginBottom: Spacing.lg,
    ...hardShadow(4),
  },
  heroBadge: {
    position: 'absolute',
    left: Spacing.lg,
    bottom: Spacing.lg,
  },
  gallery: {
    gap: Spacing.md,
    paddingBottom: Spacing.lg,
    paddingRight: Spacing.lg,
  },
  galleryItem: {
    width: 130,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    overflow: 'hidden',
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
  calendarHint: {
    marginTop: Spacing.xs,
    marginBottom: Spacing.sm,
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
