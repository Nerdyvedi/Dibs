import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { RequestCard } from '@/components/request-card';
import { STATUS_LABELS } from '@/components/thread-row';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import {
  Border,
  Colors,
  Fonts,
  MaxContentWidth,
  Radii,
  Spacing,
  StatusTints,
} from '@/constants/theme';
import { getSpace, getThread } from '@/data/mock';
import type { Message } from '@/types';

export default function ThreadScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const thread = getThread(id);

  // Local until step 4 writes messages to Firestore.
  const [messages, setMessages] = useState<Message[]>(thread?.messages ?? []);
  const [draft, setDraft] = useState('');

  if (!thread) {
    return (
      <SafeAreaView style={styles.missing}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text variant="heading">This conversation has gone.</Text>
      </SafeAreaView>
    );
  }

  const space = getSpace(thread.spaceId);

  function send() {
    const body = draft.trim();
    if (!body) return;
    setMessages((current) => [
      ...current,
      { id: `local-${current.length}`, body, mine: true, authorName: 'You' },
    ]);
    setDraft('');
  }

  return (
    <SafeAreaView style={styles.safeArea} edges={['bottom']}>
      <Stack.Screen options={{ title: thread.counterpartName }} />

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Avatar emoji={thread.counterpartAvatar} size={40} />
          <View style={styles.headerText}>
            <Text variant="spaceName">{space?.name ?? thread.counterpartName}</Text>
            <Text variant="caption" numberOfLines={1}>
              📍 {space?.neighbourhood} · Up to {space?.capacity} ppl
            </Text>
          </View>
          <Badge label={STATUS_LABELS[thread.status]} tint={StatusTints[thread.status]} />
        </View>

        <ScrollView
          contentContainerStyle={styles.messages}
          showsVerticalScrollIndicator={false}>
          <Text variant="eyebrow" color={Colors.inkFaint} style={styles.dateLabel}>
            {thread.dateLabel}
          </Text>

          <RequestCard request={thread.request} />

          {messages.map((message) => (
            <View
              key={message.id}
              style={[styles.bubbleGroup, message.mine && styles.bubbleGroupMine]}>
              {!message.mine && (
                <Text variant="caption" style={styles.author}>
                  {message.authorName}
                </Text>
              )}
              <View style={[styles.bubble, message.mine && styles.bubbleMine]}>
                <Text variant="body">{message.body}</Text>
              </View>
            </View>
          ))}
        </ScrollView>

        <View style={styles.composer}>
          <TextInput
            value={draft}
            onChangeText={setDraft}
            placeholder="Write a message…"
            placeholderTextColor={Colors.inkFaint}
            style={styles.input}
            multiline
            onSubmitEditing={send}
          />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Send message"
            onPress={send}
            style={({ pressed }) => [styles.send, pressed && styles.sendPressed]}>
            <Text variant="label" color={Colors.surface}>
              Send
            </Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  flex: {
    flex: 1,
    width: '100%',
    maxWidth: MaxContentWidth,
    alignSelf: 'center',
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: Colors.background,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.md,
    borderBottomWidth: Border.width,
    borderBottomColor: Border.color,
  },
  headerText: {
    flex: 1,
    gap: 2,
  },
  messages: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  dateLabel: {
    alignSelf: 'center',
    marginBottom: Spacing.xs,
  },
  bubbleGroup: {
    maxWidth: '85%',
    gap: Spacing.xs,
  },
  bubbleGroupMine: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  author: {
    marginLeft: Spacing.sm,
  },
  bubble: {
    padding: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    boxShadow: `3px 3px 0px ${Colors.ink}`,
  },
  bubbleMine: {
    backgroundColor: Colors.brand,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: Spacing.sm,
    padding: Spacing.lg,
    borderTopWidth: Border.width,
    borderTopColor: Border.color,
    backgroundColor: Colors.background,
  },
  input: {
    flex: 1,
    minHeight: 46,
    maxHeight: 120,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.ink,
  },
  send: {
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.ink,
  },
  sendPressed: {
    opacity: 0.8,
  },
});
