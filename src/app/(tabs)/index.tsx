import { useRouter } from 'expo-router';
import { useState } from 'react';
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

/** The homepage runs wider than the app's usual content column. */
const HOME_MAX_WIDTH = 1480;
/** Side by side hero, five-across cards (two rows of five), two-up band. */
const DESKTOP = 1024;
/** Three-across cards. */
const TABLET_WIDE = 760;
/** Two-across cards. Below this, cards scroll sideways. */
const TABLET = 560;

/** Copy from the design brief. Step 3 is a promise the team keeps by hand
 *  while venues are unclaimed: someone reaches out to the venue for you. */
const STEPS = [
  { title: 'Find a space', body: 'Browse Philadelphia venues.' },
  { title: 'Tell us what you’re planning', body: 'Share your event details.' },
  { title: 'We make it happen', body: 'We’ll reach out, coordinate, and help you get it booked.' },
];

/**
 * The front door.
 *
 * Search for a place, start planning from a popular kind of event, or see a
 * few spaces that are ready to say yes. The planning flow is still the main
 * road — every chip starts it — but the page now shows what is behind the
 * question instead of asking people to take it on faith.
 */
export default function HomeScreen() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const isDesktop = width >= DESKTOP;
  const isTablet = width >= TABLET;

  const isTabletWide = width >= TABLET_WIDE;

  const [query, setQuery] = useState('');
  const [openVenue, setOpenVenue] = useState<ShowcaseVenue | null>(null);

  function search() {
    const q = query.trim();
    router.push(q ? { pathname: '/spaces', params: { q } } : '/spaces');
  }

  const gutter = isDesktop ? Spacing.xxxl : Spacing.lg;

  const cardStyle = isDesktop
    ? styles.cardFifth
    : isTabletWide
      ? styles.cardThird
      : isTablet
        ? styles.cardHalf
        : styles.cardScroll;

  const cards = SHOWCASE_VENUES.map((venue) => (
    <View key={venue.id} style={cardStyle}>
      <ShowcaseVenueCard
        venue={venue}
        imageHeight={isDesktop ? 140 : 160}
        onPress={() => setOpenVenue(venue)}
      />
    </View>
  ));

  return (
    <SafeAreaView style={styles.safeArea} edges={[]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.scroll}>
        {/* ——— Hero ——— */}
        <View style={[styles.hero, isDesktop && styles.heroDesktop]}>
          <View
            style={[
              styles.heroCopy,
              { paddingHorizontal: gutter },
              isDesktop && styles.heroCopyDesktop,
            ]}>
            <Text style={[styles.headline, isDesktop && styles.headlineDesktop]}>
              Good things happen{'\n'}when we get{' '}
              <Text style={[styles.headline, isDesktop && styles.headlineDesktop, styles.together]}>
                together.
              </Text>
            </Text>

            <Text variant="body" style={[styles.lede, isDesktop && styles.ledeDesktop]}>
              Discover unique spaces in {PROFILE.city} for dinners, birthdays, workshops, and more.
              Tell us what you’re planning, and we’ll help make it happen.
            </Text>

            <View style={[styles.searchBar, !isTablet && styles.searchBarStacked]}>
              <View style={styles.searchField}>
                <RNText style={styles.searchIcon}>⌕</RNText>
                <TextInput
                  value={query}
                  onChangeText={setQuery}
                  onSubmitEditing={search}
                  placeholder={
                    isDesktop
                      ? 'What are you planning? (e.g. birthday dinner, art workshop)'
                      : 'What are you planning?'
                  }
                  placeholderTextColor={Colors.inkFaint}
                  returnKeyType="search"
                  accessibilityLabel="Search spaces"
                  style={styles.searchInput}
                />
              </View>
              <Pressable
                accessibilityRole="button"
                onPress={search}
                style={({ pressed }) => [
                  styles.searchButton,
                  !isTablet && styles.searchButtonStacked,
                  pressed && styles.pressed,
                ]}>
                <Text variant="heading" color={Colors.onInk}>
                  Explore spaces →
                </Text>
              </Pressable>
            </View>

            <View style={styles.chips}>
              <Text variant="label" style={styles.chipsLabel}>
                Popular:
              </Text>
              {POPULAR_CHIPS.map((chip) => (
                <Pressable
                  key={chip.label}
                  accessibilityRole="button"
                  accessibilityLabel={`Plan a ${chip.label.toLowerCase()}`}
                  onPress={() => router.push(`/plan?kind=${chip.kind}`)}
                  style={({ pressed }) => [styles.chip, pressed && styles.pressed]}>
                  <Text variant="label">{chip.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <HomeHeroImage
            style={
              isDesktop
                ? styles.heroImageDesktop
                : [styles.heroImageStacked, { marginHorizontal: gutter }]
            }
          />
        </View>

        <View style={[styles.page, { paddingHorizontal: gutter }]}>
          {/* ——— Featured spaces ——— */}
          <View style={styles.sectionHeader}>
            <Text style={[styles.sectionTitle, isDesktop && styles.sectionTitleDesktop]}>
              Spaces worth gathering in
            </Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => router.push('/spaces')}
              hitSlop={8}>
              <Text variant="bodyStrong" color={Colors.eyebrow}>
                View all spaces →
              </Text>
            </Pressable>
          </View>

          {isTablet ? (
            <View style={styles.cardGrid}>{cards}</View>
          ) : (
            // A phone gets a row to swipe rather than four stacked cards, so
            // the rest of the page is still within a thumb's reach.
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={[styles.cardRow, { paddingHorizontal: gutter }]}
              style={{ marginHorizontal: -gutter }}>
              {cards}
            </ScrollView>
          )}

          {/* ——— How it works + owners ——— */}
          <View style={[styles.band, isDesktop && styles.bandDesktop]}>
            <View style={[styles.howItWorks, isDesktop && styles.howItWorksDesktop]}>
              <View style={styles.howHeader}>
                <RNText style={styles.howGlyph}>🥂</RNText>
                <Text style={styles.bandTitle}>How Dibs Works</Text>
              </View>
              <View style={[styles.steps, isTablet && styles.stepsRow]}>
                {STEPS.map((step, index) => (
                  <View
                    key={step.title}
                    style={[
                      styles.step,
                      isTablet && styles.stepRow,
                      isTablet && index > 0 && styles.stepDivider,
                    ]}>
                    <View style={styles.stepNumber}>
                      <Text variant="heading">{index + 1}</Text>
                    </View>
                    <View style={styles.stepText}>
                      <Text variant="heading">{step.title}</Text>
                      <Text variant="caption" color={Colors.inkMuted}>
                        {step.body}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </View>

            {/*
              The other side of the marketplace. Kept on the front page because
              venue supply is what the product is short of, and the person who
              can fix that may well be here looking at somebody else's café.
            */}
            <View style={[styles.owners, isDesktop && styles.ownersDesktop]}>
              <RNText style={styles.plant} accessibilityElementsHidden>
                🪴
              </RNText>
              <Text style={styles.bandTitle}>Own a space?</Text>
              <Text variant="body" color={Colors.inkMuted} style={styles.ownersBody}>
                List your venue on Dibs to receive event inquiries and manage bookings.
              </Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/list-your-space')}
                style={({ pressed }) => [styles.claimButton, pressed && styles.pressed]}>
                <Text variant="heading">Claim your space →</Text>
              </Pressable>
            </View>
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

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scroll: {
    paddingBottom: Spacing.xxxl,
  },
  pressed: {
    opacity: 0.85,
  },

  // Hero
  hero: {
    width: '100%',
    maxWidth: HOME_MAX_WIDTH + 200,
    alignSelf: 'center',
    gap: Spacing.xl,
    paddingTop: Spacing.xl,
  },
  heroDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
    paddingTop: 0,
    minHeight: 440,
  },
  heroCopy: {
    gap: Spacing.lg,
  },
  heroCopyDesktop: {
    width: '54%',
    maxWidth: 760,
    justifyContent: 'center',
    paddingVertical: Spacing.xxxl,
    // The search bar overlaps the photo a little, as in the mockup.
    zIndex: 1,
    marginRight: -110,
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
    letterSpacing: -1.4,
  },
  together: {
    fontFamily: Fonts.displayItalic,
    textDecorationLine: 'underline',
    textDecorationColor: Colors.accent,
  },
  lede: {
    color: Colors.ink,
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
    marginTop: Spacing.sm,
    padding: 6,
    paddingLeft: Spacing.lg,
    maxWidth: 760,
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
    fontSize: 30,
    lineHeight: 34,
    color: Colors.ink,
    transform: [{ scaleX: -1 }],
  },
  searchInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: 16,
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
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brandSoft,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  heroImageDesktop: {
    flex: 1,
    borderBottomLeftRadius: 48,
  },
  heroImageStacked: {
    height: 220,
    borderRadius: Radii.xl,
  },

  // Page body
  page: {
    width: '100%',
    maxWidth: HOME_MAX_WIDTH,
    alignSelf: 'center',
  },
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
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  sectionTitleDesktop: {
    fontSize: 38,
    lineHeight: 44,
  },
  cardGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: Spacing.lg,
  },
  // Fixed fractions rather than flexGrow, so the last row of an uneven grid
  // keeps the same card width instead of stretching.
  cardFifth: {
    width: '18.4%',
  },
  cardThird: {
    width: '31.6%',
  },
  cardHalf: {
    width: '48.5%',
  },
  cardRow: {
    gap: Spacing.md,
    paddingBottom: Spacing.sm,
  },
  cardScroll: {
    width: 240,
  },

  // Band
  band: {
    gap: Spacing.lg,
    marginTop: Spacing.xxxl,
  },
  bandDesktop: {
    flexDirection: 'row',
    alignItems: 'stretch',
  },
  howItWorks: {
    padding: Spacing.xl,
    gap: Spacing.lg,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surfaceSunken,
  },
  howItWorksDesktop: {
    flex: 2.2,
    paddingHorizontal: Spacing.xxl,
  },
  howHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
  },
  howGlyph: {
    fontSize: 34,
  },
  bandTitle: {
    fontFamily: Fonts.display,
    fontSize: 28,
    lineHeight: 34,
    letterSpacing: -0.5,
    color: Colors.ink,
  },
  steps: {
    gap: Spacing.lg,
  },
  stepsRow: {
    flexDirection: 'row',
    gap: 0,
  },
  step: {
    flexDirection: 'row',
    gap: Spacing.md,
  },
  stepRow: {
    flex: 1,
    paddingHorizontal: Spacing.lg,
  },
  stepDivider: {
    borderLeftWidth: 1,
    borderLeftColor: Border.color,
  },
  stepNumber: {
    width: 34,
    height: 34,
    borderRadius: Radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.brand,
  },
  stepText: {
    flex: 1,
    gap: Spacing.xs,
  },
  owners: {
    position: 'relative',
    overflow: 'hidden',
    padding: Spacing.xl,
    gap: Spacing.sm,
    borderRadius: Radii.xl,
    backgroundColor: Colors.brandSoft,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  ownersDesktop: {
    flex: 1,
    paddingHorizontal: Spacing.xxl,
    justifyContent: 'center',
  },
  ownersBody: {
    maxWidth: 300,
  },
  plant: {
    position: 'absolute',
    right: -8,
    bottom: -10,
    fontSize: 96,
    opacity: 0.9,
  },
  claimButton: {
    alignSelf: 'flex-start',
    marginTop: Spacing.sm,
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: Colors.surface,
    ...hardShadow(4),
  },
  eventsLink: {
    alignSelf: 'center',
    marginTop: Spacing.xl,
    padding: Spacing.sm,
  },
});
