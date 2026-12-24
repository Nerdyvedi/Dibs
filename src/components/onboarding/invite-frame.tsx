import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Wordmark } from '@/components/discovery/wordmark';
import { D, useDiscoveryLayout } from '@/constants/discovery';

/**
 * The page around an invitation, for venue owners and organisers alike: the
 * wordmark, then one readable column. No site header, so an invitation reads
 * as a letter rather than a page of the site.
 */
export function InviteFrame({ children }: { children: React.ReactNode }) {
  const insets = useSafeAreaInsets();
  const { gutter, isPhone } = useDiscoveryLayout();
  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={[
        styles.scrollContent,
        { paddingHorizontal: gutter, paddingTop: insets.top + (isPhone ? 18 : 32) },
      ]}
      keyboardShouldPersistTaps="handled">
      <View style={styles.column}>
        <View style={styles.brand}>
          <Wordmark compact={isPhone} />
        </View>
        <View role="main">{children}</View>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: {
    flex: 1,
    backgroundColor: D.page,
  },
  scrollContent: {
    flexGrow: 1,
    paddingBottom: 56,
  },
  column: {
    width: '100%',
    maxWidth: 680,
    alignSelf: 'center',
  },
  brand: {
    alignSelf: 'flex-start',
    marginBottom: 32,
  },
});
