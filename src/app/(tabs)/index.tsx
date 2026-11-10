import { Image } from 'expo-image';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeHeroImage } from '@/components/home-hero-image';
import { PlannerCard } from '@/components/planner-card';
import { ShowcaseVenueCard, ShowcaseVenueSheet } from '@/components/showcase-venue-card';
import { SiteFooter } from '@/components/site-footer';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing, hardShadow } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { SHOWCASE_VENUES, type ShowcaseVenue } from '@/data/showcase-venues';
import type { EventKind } from '@/types';

/** The homepage runs wider than the app's usual content column. */
const HOME_MAX_WIDTH = 1440;
/** Side-by-side hero and "in action"; four-across occasions. */
const DESKTOP = 1024;
/** Two-across. Below this, rows scroll sideways. */
const TABLET = 600;

const STEPS = [
  { title: 'Tell us what you want', body: 'Share your idea, date, and group size.' },
  {
    title: 'Get a personalized plan',
    body: 'Dibs finds great spaces, checks availability, and suggests add-ons.',
  },
  { title: 'Bring it to life', body: 'Book, coordinate, and host with confidence.' },
];

/**
 * Occasion tiles; each starts the planning flow on its kind.
 *
 * PHOTOS: tinted with an emoji until real photos exist. To add one, put it in
 * assets/occasions/ and render it in the tile behind the label.
 */
const OCCASIONS: { label: string; kind: EventKind; glyph: string; tint: string }[] = [
  { label: 'Birthday', kind: 'party', glyph: '🎂', tint: '#C98B63' },
  { label: 'Dinner', kind: 'party', glyph: '🍽️', tint: '#B07650' },
  { label: 'Book club', kind: 'meeting', glyph: '📖', tint: '#7E8A5E' },
  { label: 'Workshop', kind: 'workshop', glyph: '🎨', tint: '#A38E6B' },
];

/** The example conversation's picks: showcase venues, not real results. */
const EXAMPLE_PICKS = SHOWCASE_VENUES.slice(0, 3);
/** The spaces row: the next three, so the two sections do not repeat. */
const POPULAR = SHOWCASE_VENUES.slice(3, 6);

/**
 * The front door: tell Dibs what you're planning, see how a request turns
 * into options, pick an occasion, or browse spaces.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP;
  const isTablet = width >= TABLET;

  const [openVenue, setOpenVenue] = useState<ShowcaseVenue | null>(null);

  // "How it works" in the nav lands here with ?section=how. Scroll to "See
  // Dibs in action" once its position is known, then drop the param so the
  // next click scrolls again.
  const scroller = useRef<ScrollView>(null);
  const [howY, setHowY] = useState<number | null>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  useEffect(() => {
    if (section !== 'how' || howY == null) return;
    scroller.current?.scrollTo({ y: Math.max(howY - Spacing.xl, 0), animated: true });
    router.setParams({ section: undefined });
  }, [section, howY, router]);

  const gutter = isDesktop ? Spacing.xxxl + Spacing.lg : Spacing.lg;

  return (
    <SafeAreaView style={styles.safeArea} edges={[]}>
      <ScrollView
        ref={scroller}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        <View style={[styles.page, { paddingHorizontal: gutter }]}>
          {/* ——— Hero ——— */}
          <View style={[styles.hero, isDesktop && styles.split]}>
            <View style={[styles.heroCopy, isDesktop && styles.half]}>
              <Text style={[styles.headline, isDesktop && styles.headlineDesktop]}>
                Good things happen{'\n'}when we get{' '}
                <Text
                  style={[styles.headline, isDesktop && styles.headlineDesktop, styles.together]}>
                  together.
                </Text>
              </Text>
              <Text variant="body" style={[styles.lede, isDesktop && styles.ledeDesktop]}>
                Your AI event concierge. Tell Dibs what you’re planning, and we’ll help bring it to
                life.
              </Text>
              <PlannerCard compact={!isTablet} />
            </View>

            <HomeHeroImage style={isDesktop ? styles.heroImageDesktop : styles.heroImageStacked} />
          </View>

          {/* ——— See Dibs in action ——— */}
          <View
            onLayout={(event) => setHowY(event.nativeEvent.layout.y)}
            style={[styles.action, isDesktop && styles.split]}>
            <View style={[styles.actionCopy, isDesktop && styles.actionCopyDesktop]}>
              <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop]}>
                See Dibs in action
              </Text>
              <Text variant="body" color={Colors.inkMuted} style={styles.actionLede}>
                From a simple idea to a fully planned event, Dibs takes care of the details.
              </Text>
              {STEPS.map((step, index) => (
                <View key={step.title} style={styles.step}>
                  <View style={styles.stepNumber}>
                    <Text style={styles.stepNumberText}>{index + 1}</Text>
                  </View>
                  <View style={styles.stepText}>
                    <Text style={styles.stepTitle}>{step.title}</Text>
                    <Text variant="caption" color={Colors.inkMuted}>
                      {step.body}
                    </Text>
                  </View>
                </View>
              ))}
            </View>

            <ExampleChat onOpen={setOpenVenue} />
          </View>

          {/* ——— Occasions ——— */}
          <SectionHeader
            title="Plan any kind of gathering"
            link="Explore all occasions →"
            onLink={() => router.push('/plan')}
            large={isDesktop}
          />
          <Row scroll={!isTablet}>
            {OCCASIONS.map((occasion) => (
              <Pressable
                key={occasion.label}
                accessibilityRole="button"
                accessibilityLabel={`Plan a ${occasion.label.toLowerCase()}`}
                onPress={() =>
                  router.push({
                    pathname: '/plan',
                    params: { kind: occasion.kind, occasion: occasion.label },
                  })
                }
                style={({ pressed }) => [
                  styles.occasion,
                  isDesktop ? styles.quarter : isTablet ? styles.halfTile : styles.occasionScroll,
                  { backgroundColor: occasion.tint },
                  pressed && styles.pressed,
                ]}>
                <RNText style={styles.occasionGlyph}>{occasion.glyph}</RNText>
                <Text style={styles.occasionLabel}>{occasion.label}</Text>
              </Pressable>
            ))}
          </Row>

          {/* ——— Spaces ——— */}
          <SectionHeader
            title={`Popular spaces in ${PROFILE.city}`}
            link="Explore more spaces →"
            onLink={() => router.push('/spaces')}
            large={isDesktop}
          />
          <Row scroll={!isTablet}>
            {POPULAR.map((venue) => (
              <View
                key={venue.id}
                style={isDesktop ? styles.third : isTablet ? styles.halfTile : styles.cardScroll}>
                <ShowcaseVenueCard
                  venue={venue}
                  imageHeight={isDesktop ? 170 : 160}
                  onPress={() => setOpenVenue(venue)}
                />
              </View>
            ))}
          </Row>
        </View>

        <SiteFooter />
      </ScrollView>

      <ShowcaseVenueSheet venue={openVenue} onClose={() => setOpenVenue(null)} />
    </SafeAreaView>
  );
}

/**
 * How a request turns into options, as an illustration. It is labelled as an
 * example because it is one: nobody typed it, and the picks are showcase
 * venues that have not confirmed anything.
 */
function ExampleChat({ onOpen }: { onOpen: (venue: ShowcaseVenue) => void }) {
  return (
    <View style={styles.chat}>
      <View style={styles.exampleTag}>
        <Text variant="eyebrow" color={Colors.inkMuted}>
          Example
        </Text>
      </View>

      <View style={styles.message}>
        <View style={[styles.avatar, styles.avatarPerson]}>
          <RNText style={styles.avatarGlyph}>🙂</RNText>
        </View>
        <View style={[styles.bubble, styles.bubbleUser]}>
          <Text variant="body">
            Planning a 30-person birthday on Nov 21 at 7 PM near 2040 Market St. Something lively
            with food and drinks!
          </Text>
        </View>
      </View>

      <View style={styles.message}>
        <View style={[styles.avatar, styles.avatarDibs]}>
          <Text style={styles.avatarDibsText}>
            d<Text style={[styles.avatarDibsText, styles.dot]}>.</Text>
          </Text>
        </View>
        <View style={styles.reply}>
          <View style={[styles.bubble, styles.bubbleDibs]}>
            <Text variant="body">Got it! Here are a few great options for your birthday:</Text>
          </View>
          <View style={styles.picks}>
            {EXAMPLE_PICKS.map((venue) => (
              <Pressable
                key={venue.id}
                accessibilityRole="button"
                accessibilityLabel={`${venue.name}, example pick`}
                onPress={() => onOpen(venue)}
                style={({ pressed }) => [styles.pick, pressed && styles.pressed]}>
                <Image
                  source={venue.image}
                  style={styles.pickImage}
                  contentFit="cover"
                  accessibilityIgnoresInvertColors
                />
                <Text variant="label" numberOfLines={1} style={styles.pickName}>
                  {venue.name}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
      </View>
    </View>
  );
}

function SectionHeader({
  title,
  link,
  onLink,
  large,
}: {
  title: string;
  link: string;
  onLink: () => void;
  large: boolean;
}) {
  return (
    <View style={styles.sectionHeader}>
      <Text style={[styles.sectionTitle, large && styles.sectionTitleDesktop]}>{title}</Text>
      <Pressable accessibilityRole="link" onPress={onLink} hitSlop={8}>
        <Text variant="bodyStrong" color={Colors.eyebrow}>
          {link}
        </Text>
      </Pressable>
    </View>
  );
}

/**
 * A row of tiles: laid out across on a wide screen, swiped sideways on a
 * narrow one, so the page below stays within a thumb's reach.
 */
function Row({ scroll, children }: { scroll: boolean; children: ReactNode }) {
  if (!scroll) return <View style={styles.row}>{children}</View>;
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      contentContainerStyle={styles.rowScroll}>
      {children}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    flexGrow: 1,
  },
  page: {
    width: '100%',
    maxWidth: HOME_MAX_WIDTH,
    alignSelf: 'center',
    paddingBottom: Spacing.xxxl,
  },
  pressed: {
    opacity: 0.85,
  },
  split: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.xxl,
  },
  half: {
    flex: 1,
  },

  // Hero
  hero: {
    gap: Spacing.xl,
    paddingTop: Spacing.xl,
  },
  heroCopy: {
    gap: Spacing.lg,
    justifyContent: 'center',
  },
  headline: {
    fontFamily: Fonts.display,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.8,
    color: Colors.ink,
  },
  headlineDesktop: {
    fontSize: 58,
    lineHeight: 62,
    letterSpacing: -1.5,
  },
  together: {
    fontFamily: Fonts.displayItalic,
    color: Colors.accent,
    textDecorationLine: 'underline',
    textDecorationColor: Colors.accent,
  },
  lede: {
    maxWidth: 460,
  },
  ledeDesktop: {
    fontSize: 18,
    lineHeight: 26,
  },
  heroImageDesktop: {
    flex: 1,
    minHeight: 460,
    borderRadius: 36,
  },
  heroImageStacked: {
    height: 240,
    borderRadius: Radii.xl,
  },

  // See Dibs in action
  action: {
    gap: Spacing.xl,
    marginTop: Spacing.xxxl,
  },
  actionCopy: {
    gap: Spacing.lg,
  },
  actionCopyDesktop: {
    flex: 0.8,
    justifyContent: 'center',
  },
  actionLede: {
    maxWidth: 360,
    marginTop: -Spacing.sm,
  },
  step: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.lg,
  },
  stepNumber: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
    backgroundColor: Colors.accentSoft,
  },
  stepNumberText: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    color: Colors.eyebrow,
  },
  stepText: {
    flex: 1,
    gap: 2,
  },
  stepTitle: {
    fontFamily: Fonts.displayBold,
    fontSize: 18,
    lineHeight: 24,
    color: Colors.ink,
  },

  // Example chat
  chat: {
    flex: 1.2,
    gap: Spacing.lg,
    padding: Spacing.xl,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(6),
  },
  exampleTag: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.lg,
  },
  message: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: Spacing.md,
  },
  avatar: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.pill,
  },
  avatarPerson: {
    backgroundColor: Colors.surfaceSunken,
  },
  avatarGlyph: {
    fontSize: 18,
  },
  avatarDibs: {
    backgroundColor: Colors.brandSoft,
  },
  avatarDibsText: {
    fontFamily: Fonts.display,
    fontSize: 20,
    lineHeight: 24,
    color: Colors.ink,
  },
  dot: {
    color: Colors.accent,
  },
  bubble: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.lg,
  },
  bubbleUser: {
    flexShrink: 1,
    maxWidth: 300,
    backgroundColor: Colors.accentSoft,
  },
  bubbleDibs: {
    alignSelf: 'flex-start',
    maxWidth: 320,
    backgroundColor: Colors.background,
  },
  reply: {
    flex: 1,
    gap: Spacing.md,
  },
  picks: {
    flexDirection: 'row',
    gap: Spacing.sm,
  },
  pick: {
    flex: 1,
    minWidth: 0,
    overflow: 'hidden',
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  pickImage: {
    height: 84,
  },
  pickName: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 6,
  },

  // Sections
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xxxl,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    fontFamily: Fonts.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  sectionTitleDesktop: {
    fontSize: 34,
    lineHeight: 40,
  },
  row: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.lg,
  },
  rowScroll: {
    gap: Spacing.md,
    paddingBottom: Spacing.xs,
  },
  quarter: {
    width: '23.8%',
  },
  third: {
    width: '32%',
  },
  halfTile: {
    width: '48.5%',
  },
  cardScroll: {
    width: 260,
  },

  // Occasions
  occasion: {
    height: 128,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderRadius: Radii.lg,
  },
  occasionScroll: {
    width: 180,
  },
  occasionGlyph: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    fontSize: 38,
  },
  occasionLabel: {
    padding: Spacing.lg,
    fontFamily: Fonts.displayBold,
    fontSize: 20,
    lineHeight: 26,
    color: Colors.onInk,
  },
});
