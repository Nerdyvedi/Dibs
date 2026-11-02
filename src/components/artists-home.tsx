import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { LotCard } from '@/components/lot-card';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useListClock, useLots } from '@/hooks/use-lots';
import { lotStatus } from '@/types';

/**
 * How it works, in the order it happens.
 *
 * Three steps because there are three. An artist deciding whether to
 * bother needs to know what they do, what we do, and how they get paid
 * — and the third is the one every other platform is vague about.
 */
const STEPS: { title: string; body: string }[] = [
  {
    title: 'Put a piece up',
    body: 'A photo, a few details, and the lowest price you would let it go for. Takes a minute.',
  },
  {
    title: 'People bid',
    body: 'Bidding runs for a few days and closes on a deadline. Late bids push the deadline out, so nobody wins by sniping.',
  },
  {
    title: 'You get paid directly',
    body: 'We introduce you to whoever won and then get out of the way. The money never passes through us, and we take none of it.',
  },
];

/**
 * The front door for artists.
 *
 * Dibs's other entrance asks what event you are planning, which is the
 * wrong first question for somebody who wants to sell a painting. This
 * is the page you can send to an artist cold.
 *
 * The headline is the finding, not a slogan: asked what is hard about
 * selling direct, artists said deciding what to charge. A sale by
 * message is one buyer, in private, with no reference price — you
 * cannot discover a price in a conversation with one person. That is
 * the thing an auction fixes, and it is the only promise on this page
 * that is actually ours to make.
 */
export default function ArtistsHome() {
  const router = useRouter();
  const columns = useGridColumns();
  const now = useListClock();

  const { data: lots, loading } = useLots(PROFILE.city);
  const open = lots.filter((lot) => lotStatus(lot, now) === 'open');

  return (
    <Screen>
      <FlatList
        data={open}
        keyExtractor={(lot) => lot.id}
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display">You don’t set the price. The room does. ✦</Text>
            <Text variant="body" style={styles.standfirst}>
              Put your work in front of people who are all looking at the same time, and let what
              they’ll pay be the answer instead of a number you had to guess.
            </Text>

            <Button
              label="Put a piece up"
              style={styles.cta}
              onPress={() => router.push('/sell')}
            />

            <View style={styles.steps}>
              {STEPS.map((step, index) => (
                <Card key={step.title} style={styles.step}>
                  <Text variant="eyebrow" color={Colors.inkFaint}>
                    {index + 1}
                  </Text>
                  <Text variant="heading">{step.title}</Text>
                  <Text variant="caption">{step.body}</Text>
                </Card>
              ))}
            </View>

            {/*
              Said plainly, because the honest version is the selling
              point. Shipping is the other thing artists told us was
              hard, and an online auction does not solve it — pretending
              otherwise is how you lose the second artist.
            */}
            <Text variant="caption" color={Colors.inkMuted} style={styles.smallprint}>
              Dibs takes no commission and never handles the money. Collection or postage is
              arranged between you and the buyer.
            </Text>

            <Text variant="title" style={styles.listHeading}>
              {loading
                ? 'Looking for work…'
                : open.length > 0
                  ? 'Taking bids now'
                  : 'Nothing is up for auction yet'}
            </Text>
            {!loading && open.length === 0 ? (
              <Text variant="caption">
                If you make things, yours could be the first piece on here.
              </Text>
            ) : null}
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            <LotCard lot={item} onPress={() => router.push(`/lot/${item.id}`)} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={Colors.ink} />
            </View>
          ) : null
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xxxl,
  },
  header: {
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  standfirst: {
    maxWidth: 560,
  },
  cta: {
    alignSelf: 'flex-start',
    marginTop: Spacing.xs,
  },
  steps: {
    marginTop: Spacing.lg,
    gap: Spacing.md,
  },
  step: {
    padding: Spacing.lg,
    gap: Spacing.xs,
  },
  smallprint: {
    marginTop: Spacing.sm,
    maxWidth: 560,
  },
  listHeading: {
    marginTop: Spacing.xl,
  },
  separator: {
    height: Spacing.lg,
  },
  row: {
    gap: Spacing.lg,
  },
  gridItem: {
    flex: 1,
  },
  empty: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
});
