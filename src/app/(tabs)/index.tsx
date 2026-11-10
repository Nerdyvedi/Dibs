import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { HomeHeroImage } from '@/components/home-hero-image';
import { ShowcaseVenueCard, ShowcaseVenueSheet } from '@/components/showcase-venue-card';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing, hardShadow } from '@/constants/theme';
import { PROFILE } from '@/data/mock';
import { SHOWCASE_VENUES, type ShowcaseVenue } from '@/data/showcase-venues';
import { POPULAR_CHIPS } from '@/lib/space-search';
import type { EventKind } from '@/types';

/** The homepage runs wider than the app's usual content column. */
const HOME_MAX_WIDTH = 1440;
/** Side-by-side hero, four-across strips and cards. */
const DESKTOP = 1024;
/** Two-across. Below this, rows scroll sideways. */
const TABLET = 600;
const FEATURED_COUNT = 4;

const CHIP_GLYPHS: Record<string, string> = {
  Birthday: '🎂',
  Dinner: '🍽️',
  Workshop: '✂️',
  'Book club': '📖',
  'Team event': '🗓️',
};

/**
 * Why Dibs, in four lines. Worded to promise only what is true today: the
 * listings are not vetted and the showcase venues have not told us their
 * capacity, so neither claim appears here.
 */
const FEATURES = [
  { glyph: '⚡', title: 'Curated spaces', body: 'Unique venues across Philly' },
  { glyph: '🗓️', title: 'Less coordination', body: 'We help with availability and details' },
  { glyph: '✨', title: 'For any occasion', body: 'Dinners, celebrations, meetups, and more' },
  { glyph: '👥', title: 'Built for groups', body: 'Small dinners to big gatherings' },
];

/**
 * The occasion tiles. Each starts the planning flow on the matching kind.
 *
 * PHOTOS: tiles show a tint and an emoji until real photos exist. To add one,
 * put it in assets/occasions/ and give the tile
 *   photo: require('../../../assets/occasions/<file>')
 */
const OCCASIONS: { label: string; kind: EventKind; glyph: string; tint: string }[] = [
  { label: 'Birthdays', kind: 'party', glyph: '🎂', tint: '#D9A07A' },
  { label: 'Dinners', kind: 'party', glyph: '🍷', tint: '#B8805C' },
  { label: 'Workshops', kind: 'workshop', glyph: '🎨', tint: '#A38E6B' },
  { label: 'Book clubs', kind: 'meeting', glyph: '📚', tint: '#7E8A5E' },
  { label: 'Team events', kind: 'meeting', glyph: '🌆', tint: '#C97A4F' },
  { label: 'Celebrations', kind: 'party', glyph: '🪩', tint: '#6E4F7E' },
];

/** The three steps, from the design. Step 2 is what the planning flow does:
 *  the team finds and lines up spaces for a posted event. */
const STEPS = [
  { glyph: '✍️', title: '1. Tell us your plans', body: 'Share what you’re looking for (e.g. dinner for 15).' },
  { glyph: '✨', title: '2. Get the best options', body: 'We find and compare spaces that fit your needs.' },
  { glyph: '🗓️', title: '3. Make it happen', body: 'Book your space and get ready to bring your people together.' },
];

/**
 * The front door.
 *
 * One question — what are you planning — asked three ways: a box to type
 * into, chips for the common answers, and occasion tiles further down. All
 * three start the planning flow. Below that, the kind of places Dibs is for,
 * and how it works.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP;
  const isTablet = width >= TABLET;

  const [query, setQuery] = useState('');
  const [openVenue, setOpenVenue] = useState<ShowcaseVenue | null>(null);

  // "How it works" in the nav lands here with ?section=how. Scroll to the
  // steps once their position is known, then drop the param so the next
  // click scrolls again.
  const scroller = useRef<ScrollView>(null);
  const [stepsY, setStepsY] = useState<number | null>(null);
  const { section } = useLocalSearchParams<{ section?: string }>();
  useEffect(() => {
    if (section !== 'how' || stepsY == null) return;
    scroller.current?.scrollTo({ y: Math.max(stepsY - Spacing.xl, 0), animated: true });
    router.setParams({ section: undefined });
  }, [section, stepsY, router]);

  function plan() {
    const q = query.trim();
    router.push(q ? { pathname: '/plan', params: { q } } : '/plan');
  }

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
          <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
            <View style={[styles.heroCopy, isDesktop && styles.heroCopyDesktop]}>
              <Text style={[styles.headline, isDesktop && styles.headlineDesktop]}>
                Good things happen{'\n'}when we get{' '}
                <Text
                  style={[styles.headline, isDesktop && styles.headlineDesktop, styles.together]}>
                  together.
                </Text>
              </Text>

              <Text variant="body" style={[styles.lede, isDesktop && styles.ledeDesktop]}>
                From intimate dinners to workshops and celebrations, find the perfect space in{' '}
                {PROFILE.city} and bring your people together.
              </Text>

              <View style={[styles.searchBar, !isTablet && styles.searchBarStacked]}>
                <View style={styles.searchField}>
                  <RNText style={styles.searchIcon}>✦</RNText>
                  <TextInput
                    value={query}
                    onChangeText={setQuery}
                    onSubmitEditing={plan}
                    placeholder={
                      isTablet
                        ? 'What are you planning? (e.g. birthday dinner for 15, book club)'
                        : 'What are you planning?'
                    }
                    placeholderTextColor={Colors.inkFaint}
                    returnKeyType="go"
                    accessibilityLabel="What are you planning?"
                    style={styles.searchInput}
                  />
                </View>
                <Pressable
                  accessibilityRole="button"
                  onPress={plan}
                  style={({ pressed }) => [
                    styles.searchButton,
                    !isTablet && styles.searchButtonStacked,
                    pressed && styles.pressed,
                  ]}>
                  <Text variant="heading" color={Colors.onInk}>
                    Plan my event →
                  </Text>
                </Pressable>
              </View>

              <View style={styles.chips}>
                <Text variant="bodyStrong" style={styles.chipsLabel}>
                  Popular:
                </Text>
                {POPULAR_CHIPS.map((chip) => (
                  <Pressable
                    key={chip.label}
                    accessibilityRole="button"
                    accessibilityLabel={`Plan a ${chip.label.toLowerCase()}`}
                    onPress={() => router.push(`/plan?kind=${chip.kind}`)}
                    style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                    <RNText style={styles.chipGlyph}>{CHIP_GLYPHS[chip.label]}</RNText>
                    <Text variant="label">{chip.label}</Text>
                  </Pressable>
                ))}
              </View>
            </View>

            <HomeHeroImage style={isDesktop ? styles.heroImageDesktop : styles.heroImageStacked} />
          </View>

          {/* ——— Why Dibs ——— */}
          <View style={[styles.features, isTablet && styles.featuresRow]}>
            {FEATURES.map((feature, index) => (
              <View
                key={feature.title}
                style={[
                  styles.feature,
                  isTablet && (isDesktop ? styles.featureQuarter : styles.featureHalf),
                  isDesktop && index > 0 && styles.featureDivider,
                ]}>
                <RNText style={styles.featureGlyph}>{feature.glyph}</RNText>
                <View style={styles.featureText}>
                  <Text variant="heading">{feature.title}</Text>
                  <Text variant="caption" color={Colors.inkMuted}>
                    {feature.body}
                  </Text>
                </View>
              </View>
            ))}
          </View>

          {/* ——— Explore by occasion ——— */}
          <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop]}>
            Explore by occasion
          </Text>
          <Row scroll={!isDesktop}>
            {OCCASIONS.map((occasion) => (
              <Pressable
                key={occasion.label}
                accessibilityRole="button"
                accessibilityLabel={`Plan ${occasion.label.toLowerCase()}`}
                onPress={() => router.push(`/plan?kind=${occasion.kind}`)}
                style={({ pressed }) => [
                  styles.occasion,
                  isDesktop ? styles.occasionSixth : styles.occasionScroll,
                  { backgroundColor: occasion.tint },
                  pressed && styles.pressed,
                ]}>
                <RNText style={styles.occasionGlyph}>{occasion.glyph}</RNText>
                <Text style={styles.occasionLabel}>{occasion.label}</Text>
              </Pressable>
            ))}
          </Row>

          {/* ——— Spaces ——— */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop, styles.flush]}>
              Spaces worth gathering in {PROFILE.city}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => router.push('/spaces')} hitSlop={8}>
              <Text variant="bodyStrong" color={Colors.eyebrow}>
                View all spaces →
              </Text>
            </Pressable>
          </View>
          <Row scroll={!isTablet}>
            {SHOWCASE_VENUES.slice(0, FEATURED_COUNT).map((venue) => (
              <View
                key={venue.id}
                style={isDesktop ? styles.cardQuarter : isTablet ? styles.cardHalf : styles.cardScroll}>
                <ShowcaseVenueCard
                  venue={venue}
                  imageHeight={isDesktop ? 150 : 160}
                  onPress={() => setOpenVenue(venue)}
                />
              </View>
            ))}
          </Row>

          {/* ——— How it works ——— */}
          <View
            onLayout={(event) => setStepsY(event.nativeEvent.layout.y)}
            style={[styles.steps, isDesktop && styles.stepsDesktop]}>
            <Text style={[styles.stepsTitle, isDesktop && styles.stepsTitleDesktop]}>
              Plan your event{isDesktop ? '\n' : ' '}in three simple steps
            </Text>
            {STEPS.map((step, index) => (
              <View key={step.title} style={[styles.stepWrap, isDesktop && styles.stepWrapDesktop]}>
                <View style={styles.step}>
                  <View style={styles.stepIcon}>
                    <RNText style={styles.stepGlyph}>{step.glyph}</RNText>
                  </View>
                  <View style={styles.stepText}>
                    <Text variant="heading">{step.title}</Text>
                    <Text variant="caption" color={Colors.inkMuted}>
                      {step.body}
                    </Text>
                  </View>
                </View>
                {isDesktop && index < STEPS.length - 1 && (
                  <Text variant="heading" color={Colors.inkFaint} style={styles.stepArrow}>
                    →
                  </Text>
                )}
              </View>
            ))}
          </View>

          {/* Quiet, deliberately: events are the output here, not the product. */}
          <Pressable
            accessibilityRole="link"
            onPress={() => router.push('/events')}
            hitSlop={8}
            style={styles.eventsLink}>
            <Text variant="label" color={Colors.eyebrow}>
              See what’s on in {PROFILE.city} →
            </Text>
          </Pressable>
        </View>
      </ScrollView>

      <ShowcaseVenueSheet venue={openVenue} onClose={() => setOpenVenue(null)} />
    </SafeAreaView>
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
    paddingBottom: Spacing.xxxl,
  },
  page: {
    width: '100%',
    maxWidth: HOME_MAX_WIDTH,
    alignSelf: 'center',
  },
  pressed: {
    opacity: 0.85,
  },
  flush: {
    marginTop: 0,
    marginBottom: 0,
  },

  // Hero
  hero: {
    gap: Spacing.xl,
    paddingTop: Spacing.xl,
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    gap: Spacing.xl,
  },
  heroCopy: {
    gap: Spacing.lg,
  },
  heroCopyDesktop: {
    flex: 1.15,
    justifyContent: 'center',
    paddingVertical: Spacing.lg,
  },
  headline: {
    fontFamily: Fonts.display,
    fontSize: 40,
    lineHeight: 44,
    letterSpacing: -0.8,
    color: Colors.ink,
  },
  headlineDesktop: {
    fontSize: 60,
    lineHeight: 64,
    letterSpacing: -1.6,
  },
  together: {
    fontFamily: Fonts.displayItalic,
    color: Colors.accent,
    textDecorationLine: 'underline',
    textDecorationColor: Colors.accent,
  },
  lede: {
    maxWidth: 480,
  },
  ledeDesktop: {
    fontSize: 18,
    lineHeight: 26,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    padding: 6,
    paddingLeft: Spacing.lg,
    maxWidth: 640,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(6),
  },
  searchBarStacked: {
    flexDirection: 'column',
    alignItems: 'stretch',
    borderRadius: Radii.lg,
    padding: Spacing.sm,
    paddingLeft: Spacing.sm,
  },
  searchField: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    paddingHorizontal: Spacing.xs,
  },
  searchIcon: {
    fontSize: 20,
    color: Colors.accent,
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.ink,
    outlineStyle: 'none',
  } as object,
  searchButton: {
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  searchButtonStacked: {
    alignItems: 'center',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  chipsLabel: {
    marginRight: Spacing.xs,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: Spacing.md,
    paddingVertical: 6,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brandSoft,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  chipGlyph: {
    fontSize: 14,
  },
  heroImageDesktop: {
    flex: 1,
    minHeight: 360,
    borderRadius: Radii.xl,
  },
  heroImageStacked: {
    height: 220,
    borderRadius: Radii.xl,
  },

  // Feature strip
  features: {
    gap: Spacing.lg,
    marginTop: Spacing.xxl,
  },
  featuresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  feature: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  featureQuarter: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  featureHalf: {
    width: '47%',
  },
  featureDivider: {
    borderLeftWidth: 1,
    borderLeftColor: Border.color,
  },
  featureGlyph: {
    fontSize: 26,
  },
  featureText: {
    flex: 1,
    gap: 2,
  },

  // Sections
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'baseline',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginTop: Spacing.xxl,
    marginBottom: Spacing.lg,
  },
  sectionTitle: {
    marginTop: Spacing.xxl,
    marginBottom: Spacing.lg,
    fontFamily: Fonts.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  sectionTitleDesktop: {
    fontSize: 32,
    lineHeight: 38,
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

  // Occasions
  occasion: {
    height: 104,
    overflow: 'hidden',
    justifyContent: 'flex-end',
    borderRadius: Radii.lg,
  },
  occasionSixth: {
    width: '15.6%',
  },
  occasionScroll: {
    width: 160,
  },
  occasionGlyph: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    fontSize: 34,
  },
  occasionLabel: {
    padding: Spacing.md,
    fontFamily: Fonts.displayBold,
    fontSize: 19,
    lineHeight: 24,
    color: Colors.onInk,
  },

  // Spaces
  cardQuarter: {
    width: '23.6%',
  },
  cardHalf: {
    width: '48.5%',
  },
  cardScroll: {
    width: 250,
  },

  // Steps
  steps: {
    marginTop: Spacing.xxxl,
    padding: Spacing.xl,
    gap: Spacing.lg,
    borderRadius: Radii.xl,
    backgroundColor: Colors.brandSoft,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  stepsDesktop: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: Spacing.xxl,
    gap: Spacing.xl,
  },
  stepsTitle: {
    fontFamily: Fonts.display,
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  stepsTitleDesktop: {
    width: 330,
    fontSize: 30,
    lineHeight: 36,
  },
  stepWrap: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stepWrapDesktop: {
    flex: 1,
    gap: Spacing.md,
  },
  step: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  stepIcon: {
    width: 52,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: Radii.md,
    backgroundColor: Colors.surface,
    ...hardShadow(3),
  },
  stepGlyph: {
    fontSize: 24,
  },
  stepText: {
    flex: 1,
    gap: 2,
  },
  stepArrow: {
    fontSize: 22,
  },
  eventsLink: {
    alignSelf: 'center',
    marginTop: Spacing.xl,
    padding: Spacing.sm,
  },
});
