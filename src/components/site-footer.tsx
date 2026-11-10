import { useRouter, type Href } from 'expo-router';
import { Linking, Pressable, StyleSheet, Text as RNText, View, useWindowDimensions } from 'react-native';

import { Text } from '@/components/ui/text';
import { SITE } from '@/constants/site';
import { Colors, Fonts, Spacing } from '@/constants/theme';

/** Deep espresso, from the design; the only dark surface in the app. */
const FOOTER_BG = '#3B2A20';
const FOOTER_TEXT = '#F6F1E9';
const FOOTER_MUTED = '#CDBFB0';

const COLUMNS: { heading: string; links: { label: string; href: Href }[] }[] = [
  {
    heading: 'Company',
    links: [
      { label: 'About', href: '/about' },
      { label: 'Contact', href: '/contact' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { label: 'Explore spaces', href: '/spaces' },
      { label: 'How it works', href: '/?section=how' },
      { label: 'For space owners', href: '/list-your-space' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { label: 'Privacy', href: '/privacy' },
      { label: 'Terms', href: '/terms' },
    ],
  },
];

/** Social links that have a URL set in constants/site.ts; none are invented. */
const SOCIALS = [
  { label: 'Instagram', url: SITE.instagramUrl },
  { label: 'LinkedIn', url: SITE.linkedinUrl },
].filter((social): social is { label: string; url: string } => Boolean(social.url));

export function SiteFooter() {
  const router = useRouter();
  const { width } = useWindowDimensions();
  const wide = width >= 900;

  return (
    <View style={styles.footer}>
      <View style={[styles.inner, wide && styles.innerWide]}>
        <View style={[styles.brand, wide && styles.brandWide]}>
          <RNText style={styles.wordmark}>
            dibs<RNText style={styles.dot}>.</RNText>
          </RNText>
          <Text variant="body" color={FOOTER_TEXT} style={styles.tagline}>
            The AI event concierge for real-world gatherings.
          </Text>
        </View>

        <View style={styles.columns}>
          {COLUMNS.map((column) => (
            <View key={column.heading} style={styles.column}>
              <Text variant="bodyStrong" color={FOOTER_TEXT}>
                {column.heading}
              </Text>
              {column.links.map((link) => (
                <Pressable
                  key={link.label}
                  accessibilityRole="link"
                  onPress={() => router.push(link.href)}
                  hitSlop={4}>
                  <Text variant="caption" color={FOOTER_MUTED}>
                    {link.label}
                  </Text>
                </Pressable>
              ))}
            </View>
          ))}
        </View>

        {SOCIALS.length > 0 && (
          <View style={styles.socials}>
            {SOCIALS.map((social) => (
              <Pressable
                key={social.label}
                accessibilityRole="link"
                onPress={() => Linking.openURL(social.url)}
                hitSlop={4}>
                <Text variant="label" color={FOOTER_TEXT}>
                  {social.label}
                </Text>
              </Pressable>
            ))}
          </View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  footer: {
    marginTop: Spacing.xxxl,
    paddingVertical: Spacing.xxl,
    paddingHorizontal: Spacing.lg,
    backgroundColor: FOOTER_BG,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
  },
  inner: {
    width: '100%',
    maxWidth: 1440,
    alignSelf: 'center',
    gap: Spacing.xl,
  },
  innerWide: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingHorizontal: Spacing.xxxl,
  },
  brand: {
    gap: Spacing.sm,
  },
  brandWide: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.xl,
  },
  wordmark: {
    fontFamily: Fonts.display,
    fontSize: 40,
    lineHeight: 46,
    letterSpacing: -1,
    color: FOOTER_TEXT,
  },
  dot: {
    color: Colors.accent,
  },
  tagline: {
    maxWidth: 240,
  },
  columns: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.xxl,
  },
  column: {
    gap: Spacing.xs,
    minWidth: 110,
  },
  socials: {
    flexDirection: 'row',
    gap: Spacing.lg,
  },
});
