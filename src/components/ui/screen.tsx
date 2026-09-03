import type { ReactNode } from 'react';
import { ScrollView, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Colors, MaxContentWidth, Spacing } from '@/constants/theme';

type ScreenProps = {
  children: ReactNode;
  /** Wrap the content in a ScrollView. */
  scroll?: boolean;
  /** Skip the top safe-area inset when a header already handles it. */
  edges?: ('top' | 'bottom')[];
  /** Override the content cap — forms want a narrower column than grids. */
  maxWidth?: number;
  contentStyle?: StyleProp<ViewStyle>;
};

/** Cream canvas with safe-area padding and a max width for tablets and web. */
export function Screen({
  children,
  scroll = false,
  edges = ['top'],
  maxWidth = MaxContentWidth,
  contentStyle,
}: ScreenProps) {
  const inner = <View style={[styles.content, { maxWidth }, contentStyle]}>{children}</View>;

  return (
    <SafeAreaView style={styles.safeArea} edges={edges}>
      {scroll ? (
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}>
          {inner}
        </ScrollView>
      ) : (
        inner
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: Spacing.xxxl,
  },
  content: {
    flex: 1,
    width: '100%',
    alignSelf: 'center',
  },
});
