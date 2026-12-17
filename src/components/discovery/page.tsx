import { forwardRef, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import { D, DFonts, DISCOVERY_MAX_WIDTH, useDiscoveryLayout } from '@/constants/discovery';

import { DButton } from './buttons';

/**
 * The frame every discovery screen sits in: a white, scrolling page with the
 * content capped at the design's width, and a quiet footer.
 */
export const DiscoveryPage = forwardRef<ScrollView, { children: ReactNode }>(
  function DiscoveryPage({ children }, ref) {
    const { gutter, isPhone, isTabletOrPhone } = useDiscoveryLayout();
    return (
      <ScrollView
        ref={ref}
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled">
        <View
          role="main"
          style={[
            styles.main,
            {
              paddingHorizontal: gutter,
              paddingTop: isPhone ? 15 : 25,
              paddingBottom: isPhone ? 48 : isTabletOrPhone ? 60 : 72,
            },
          ]}>
          {children}
        </View>
        <View style={styles.footerRule}>
          <View
            role="contentinfo"
            style={[styles.footer, { paddingHorizontal: gutter, paddingVertical: isPhone ? 18 : 22 }]}>
            <Text style={styles.footerText}>Philadelphia, PA</Text>
            <Text style={styles.footerText}>© Dibs</Text>
          </View>
        </View>
      </ScrollView>
    );
  },
);

/**
 * The line above the cards: a heading on the left, the count (and a way to
 * clear a search) on the right.
 */
export function ResultsHeader({
  title,
  subtitle,
  count,
  onClear,
  level = 2,
}: {
  title: string;
  subtitle?: string;
  count?: string;
  /** Shown as "Clear search" when set. */
  onClear?: () => void;
  level?: 1 | 2;
}) {
  const { isPhone } = useDiscoveryLayout();
  return (
    <View style={[styles.resultsHeader, isPhone && styles.resultsHeaderPhone]}>
      <View style={styles.resultsTitleBox}>
        <Text
          role="heading"
          aria-level={level}
          style={[
            styles.resultsTitle,
            level === 1 && styles.pageTitle,
            isPhone && styles.resultsTitlePhone,
          ]}>
          {title}
        </Text>
        {subtitle ? (
          <Text style={[styles.subtitle, isPhone && styles.subtitlePhone]}>{subtitle}</Text>
        ) : null}
      </View>
      <View style={[styles.meta, isPhone && styles.metaPhone]}>
        {onClear ? (
          <Pressable accessibilityRole="button" onPress={onClear} hitSlop={8}>
            <Text style={[styles.clear, isPhone && styles.metaTextPhone]}>Clear search</Text>
          </Pressable>
        ) : null}
        {/* Always rendered, so a changed count is announced. */}
        <Text
          accessibilityLiveRegion="polite"
          role="status"
          style={[styles.count, isPhone && styles.metaTextPhone]}>
          {count ?? ''}
        </Text>
      </View>
    </View>
  );
}

/** A brief reason and one way forward. */
export function EmptyState({
  title,
  body,
  action,
  onAction,
}: {
  title: string;
  body: string;
  action?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.empty}>
      <Text role="heading" aria-level={2} style={styles.emptyTitle}>
        {title}
      </Text>
      <Text style={styles.emptyBody}>{body}</Text>
      {action && onAction ? <DButton label={action} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: D.page,
  },
  scrollContent: {
    flexGrow: 1,
  },
  main: {
    flexGrow: 1,
    width: '100%',
    maxWidth: DISCOVERY_MAX_WIDTH,
    alignSelf: 'center',
  },
  footerRule: {
    width: '100%',
    maxWidth: DISCOVERY_MAX_WIDTH,
    alignSelf: 'center',
  },
  footer: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderTopWidth: 1,
    borderTopColor: D.line,
  },
  footerText: {
    fontFamily: DFonts.regular,
    fontSize: 13,
    color: D.muted,
  },
  resultsHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    marginBottom: 19,
  },
  resultsHeaderPhone: {
    alignItems: 'flex-start',
    gap: 10,
    marginBottom: 15,
  },
  resultsTitleBox: {
    flexShrink: 1,
  },
  resultsTitle: {
    fontFamily: DFonts.bold,
    fontSize: 26,
    lineHeight: 31,
    letterSpacing: -0.9,
    color: D.ink,
  },
  pageTitle: {
    fontSize: 32,
    lineHeight: 38,
    letterSpacing: -1.2,
  },
  resultsTitlePhone: {
    fontSize: 21,
    lineHeight: 26,
    letterSpacing: -0.7,
  },
  subtitle: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 23,
    color: D.muted,
    marginTop: 6,
  },
  subtitlePhone: {
    fontSize: 14,
    lineHeight: 20,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    flexShrink: 0,
  },
  metaPhone: {
    flexDirection: 'column',
    alignItems: 'flex-end',
    gap: 5,
    paddingTop: 3,
  },
  count: {
    fontFamily: DFonts.semi,
    fontSize: 14,
    color: D.muted,
  },
  clear: {
    fontFamily: DFonts.regular,
    fontSize: 14,
    color: D.ink,
    textDecorationLine: 'underline',
    paddingVertical: 4,
  },
  metaTextPhone: {
    fontSize: 12,
  },
  empty: {
    alignItems: 'center',
    alignSelf: 'center',
    maxWidth: 540,
    paddingVertical: 84,
    paddingHorizontal: 16,
  },
  emptyTitle: {
    fontFamily: DFonts.bold,
    fontSize: 24,
    lineHeight: 30,
    letterSpacing: -0.6,
    color: D.ink,
    textAlign: 'center',
    marginBottom: 12,
  },
  emptyBody: {
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 23,
    color: D.muted,
    textAlign: 'center',
    marginBottom: 22,
  },
});
