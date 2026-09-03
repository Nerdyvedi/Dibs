import { Redirect, Stack, useLocalSearchParams } from 'expo-router';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ThreadConversation } from '@/components/thread-conversation';
import { Colors, MaxContentWidth } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useThread } from '@/hooks/use-threads';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isWide = useIsWide();
  const { data: thread } = useThread(id);

  // On desktop the conversation lives beside the inbox, so a direct link to a
  // thread belongs there rather than on its own page.
  if (isWide) {
    return <Redirect href="/messages" />;
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: thread?.spaceName ?? 'Conversation' }} />
      <ThreadConversation threadId={id} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
    backgroundColor: Colors.background,
  },
});
