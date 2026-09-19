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
          showsVerticalScrollIndicator={false}
          /*
           * Without this, a tap while the keyboard is open is spent closing
           * the keyboard and never reaches what was tapped — React Native
           * defaults to "never". Every form in this app lives inside this
           * ScrollView, so the cost is one wasted tap on anything you press
           * straight after typing: an address suggestion, a pill, Continue.
           *
           * "handled" passes the tap to a child that wants it, and still
           * dismisses the keyboard when the tap lands on nothing.
           */
          keyboardShouldPersistTaps="handled">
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
