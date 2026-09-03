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

import { RequestCard } from '@/components/request-card';
import { STATUS_LABELS } from '@/components/thread-row';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing, StatusTints } from '@/constants/theme';
import { getSpace, getThread } from '@/data/mock';
import type { Message } from '@/types';

/**
 * One conversation: the pinned request, the messages, and the composer.
 * Rendered full-screen on phones (thread/[id]) and beside the inbox on
 * desktop, so both paths behave identically.
 */
export function ThreadConversation({ threadId }: { threadId: string }) {
  const thread = getThread(threadId);

  // Local until messages move to Firestore.
  const [messages, setMessages] = useState<Message[]>(thread?.messages ?? []);
  const [draft, setDraft] = useState('');

  if (!thread) {
    return (
      <View style={styles.missing}>
        <Text variant="heading">This conversation has gone.</Text>
      </View>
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

      <ScrollView contentContainerStyle={styles.messages} showsVerticalScrollIndicator={false}>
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
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  missing: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.xl,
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
