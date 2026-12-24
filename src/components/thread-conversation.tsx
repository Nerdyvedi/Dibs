import { useRouter } from 'expo-router';
import { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  TextInput,
  View,
} from 'react-native';

import { PublishEventSheet } from '@/components/publish-event-sheet';
import { RequestCard } from '@/components/request-card';
import { STATUS_LABELS } from '@/components/thread-row';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/pill';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing, StatusTints } from '@/constants/theme';
import { useMessages, useThread } from '@/hooks/use-threads';
import { useSpace } from '@/hooks/use-spaces';
import { createEvent } from '@/lib/events';
import { attachEvent, approveThread, declineThread, sendMessage } from '@/lib/threads';
import { useAuth } from '@/state/auth';
import {
  counterpartOf,
  type EventVisibility,
  type Message,
  type Space,
  type Thread,
} from '@/types';

/**
 * One conversation: the pinned request, the messages, and the composer.
 * Rendered full-screen on phones and beside the inbox on desktop, so both
 * paths behave identically.
 *
 * The host sees approve and decline controls; the organizer doesn't. Which
 * side you are on is decided by comparing uid to the thread's ownerId, so a
 * single component serves both.
 */
export function ThreadConversation({ threadId }: { threadId: string }) {
  const { user } = useAuth();
  const { data: thread, loading, error } = useThread(threadId);
  const { data: messages } = useMessages(threadId);
  const { data: space } = useSpace(thread?.spaceId);

  return (
    <ThreadConversationView
      space={space}
      onPublish={async ({ capacity, visibility }) => {
        if (!thread || !user) return;

        const eventId = await createEvent({
          title: thread.request?.title ?? 'An event',
          description: thread.request?.description ?? '',
          organizerId: user.uid,
          organizerName: user.displayName?.trim() || thread.organizerName,
          venueId: thread.spaceId,
          venueName: thread.spaceName,
          neighbourhood: space?.neighbourhood ?? '',
          city: space?.city ?? '',
          date: thread.request?.date ?? '',
          dateISO: thread.request?.dateISO ?? '',
          time: thread.request?.time ?? '',
          capacity,
          ...(thread.request?.ticketPrice ? { ticketPrice: thread.request.ticketPrice } : {}),
          visibility,
          ...(space?.photos[0] ? { photoUrl: space.photos[0] } : {}),
          threadId,
        });

        // Link it back so the conversation shows what it produced.
        await attachEvent(threadId, eventId);
      }}
      thread={thread}
      messages={messages}
      uid={user?.uid ?? ''}
      loading={loading}
      error={error}
      onSend={(body) =>
        sendMessage(threadId, body, {
          uid: user?.uid ?? '',
          name: user?.displayName?.trim() || 'You',
        })
      }
      onApprove={() => approveThread(threadId, thread?.spaceId ?? '', thread?.request?.dateISO)}
      onDecline={() =>
        declineThread(
          threadId,
          thread?.spaceId ?? '',
          thread?.request?.dateISO,
          thread?.status === 'approved',
        )
      }
    />
  );
}

type ThreadConversationViewProps = {
  thread: Thread | null;
  messages: Message[];
  /** The listing, for the publish sheet's photo and capacity ceiling. */
  space?: Space | null;
  onPublish?: (values: { capacity: number; visibility: EventVisibility }) => Promise<void>;
  /** Whose side the conversation is rendered from. */
  uid: string;
  loading?: boolean;
  error?: string | null;
  onSend: (body: string) => Promise<void> | void;
  onApprove: () => void;
  onDecline: () => void;
};

/** Presentational half — no hooks beyond local draft state. */
export function ThreadConversationView({
  thread,
  messages,
  space = null,
  onPublish,
  uid,
  loading = false,
  error = null,
  onSend,
  onApprove,
  onDecline,
}: ThreadConversationViewProps) {
  const router = useRouter();
  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [publishing, setPublishing] = useState(false);

  if (loading) {
    return (
      <View style={styles.centered}>
        <ActivityIndicator color={Colors.ink} />
      </View>
    );
  }

  if (error || !thread) {
    return (
      <View style={styles.centered}>
        <Text variant="heading">{error ?? 'This conversation has gone.'}</Text>
      </View>
    );
  }

  const counterpart = counterpartOf(thread, uid);
  const isHost = uid === thread.ownerId;
  // A space owner wrote to an organiser from their profile: a conversation,
  // not a request, so there is nothing to approve, decline or publish.
  const isEnquiry = thread.origin === 'profile' || !thread.request;

  async function send() {
    const body = draft.trim();
    if (!body) return;

    setDraft('');
    setSending(true);
    try {
      await onSend(body);
    } catch {
      // Put the text back so it isn't lost to a failed write.
      setDraft(body);
    } finally {
      setSending(false);
    }
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.header}>
        <Avatar emoji={thread.spaceEmoji} size={40} />
        <View style={styles.headerText}>
          <Text variant="spaceName">{thread.spaceName}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`View ${counterpart.name}'s profile`}
            onPress={() => router.push(`/user/${counterpart.uid}`)}
            hitSlop={6}>
            <Text variant="caption" numberOfLines={1} color={Colors.eyebrow}>
              with {counterpart.name} →
            </Text>
          </Pressable>
        </View>
        {isEnquiry ? (
          <Badge label="Enquiry" tint={StatusTints.flat} />
        ) : (
          <Badge label={STATUS_LABELS[thread.status]} tint={StatusTints[thread.status]} />
        )}
      </View>

      {isHost && !isEnquiry && thread.status !== 'approved' && thread.status !== 'declined' && (
        <View style={styles.hostActions}>
          <Pressable
            accessibilityRole="button"
            onPress={onApprove}
            style={({ pressed }) => [styles.action, styles.approve, pressed && styles.pressed]}>
            <Text variant="label">✓ Approve</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={onDecline}
            style={({ pressed }) => [styles.action, styles.decline, pressed && styles.pressed]}>
            <Text variant="label">Decline</Text>
          </Pressable>
        </View>
      )}

      <ScrollView contentContainerStyle={styles.messages} showsVerticalScrollIndicator={false}>
        {thread.request && !isEnquiry ? (
          <RequestCard request={thread.request} />
        ) : (
          <View style={styles.enquiryCard}>
            <Text variant="eyebrow" color={Colors.inkMuted}>
              ✦ From a profile
            </Text>
            <Text variant="body" style={styles.enquiryText}>
              {isHost
                ? `You reached out to ${thread.organizerName} on behalf of ${thread.spaceName}.`
                : `${thread.ownerName} from ${thread.spaceName} found your profile and would like to host your events.`}
            </Text>
          </View>
        )}

        {thread.status === 'approved' && !isHost && !isEnquiry && (
          <View style={styles.publishCard}>
            {thread.eventId ? (
              <>
                <Text variant="eyebrow" color={Colors.inkMuted}>
                  ✦ Published
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => router.push(`/event/${thread.eventId}`)}
                  hitSlop={6}>
                  <Text variant="bodyStrong" color={Colors.eyebrow}>
                    View the event →
                  </Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text variant="bodyStrong">It’s agreed — publish it?</Text>
                <Text variant="caption" style={styles.publishCopy}>
                  Decide who can see it and how many places there are.
                </Text>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => setPublishing(true)}
                  style={({ pressed }) => [styles.publishButton, pressed && styles.pressed]}>
                  <Text variant="label" color={Colors.surface}>
                    ✦ Publish this event
                  </Text>
                </Pressable>
              </>
            )}
          </View>
        )}

        {thread.status === 'approved' && !isEnquiry && (
          <View style={styles.addressCard}>
            <Text variant="eyebrow" color={Colors.inkMuted}>
              📍 Where to go
            </Text>
            <Text variant="bodyStrong" style={styles.addressText}>
              {thread.address ?? 'The host hasn’t added an address — ask them here.'}
            </Text>
          </View>
        )}

        {messages.map((message) => {
          const mine = message.authorId === uid;
          return (
            <View key={message.id} style={[styles.bubbleGroup, mine && styles.bubbleGroupMine]}>
              {!mine && (
                <Text variant="caption" style={styles.author}>
                  {message.authorName}
                </Text>
              )}
              <View style={[styles.bubble, mine && styles.bubbleMine]}>
                <Text variant="body">{message.body}</Text>
              </View>
            </View>
          );
        })}
      </ScrollView>

      {onPublish && (
        <PublishEventSheet
          visible={publishing}
          onClose={() => setPublishing(false)}
          thread={thread}
          space={space}
          onPublish={onPublish}
        />
      )}

      <View style={styles.composer}>
        <TextInput
          value={draft}
          onChangeText={setDraft}
          placeholder="Write a message…"
          placeholderTextColor={Colors.inkFaint}
          style={styles.input}
          multiline
          editable={!sending}
          onSubmitEditing={send}
        />
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Send message"
          onPress={send}
          style={({ pressed }) => [styles.send, pressed && styles.pressed]}>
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
  centered: {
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
  hostActions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    padding: Spacing.lg,
    paddingBottom: 0,
  },
  action: {
    paddingVertical: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radii.pill,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  approve: {
    backgroundColor: StatusTints.approved,
  },
  decline: {
    backgroundColor: Colors.surface,
  },
  messages: {
    padding: Spacing.lg,
    gap: Spacing.md,
  },
  publishCard: {
    gap: Spacing.xs,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  publishCopy: {
    marginBottom: Spacing.sm,
  },
  publishButton: {
    alignSelf: 'flex-start',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
    borderWidth: Border.width,
    borderColor: Border.color,
  },
  enquiryCard: {
    gap: Spacing.xs,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.brandSoft,
  },
  enquiryText: {
    marginTop: Spacing.xs,
  },
  addressCard: {
    gap: Spacing.xs,
    padding: Spacing.lg,
    borderRadius: Radii.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: StatusTints.approved,
  },
  addressText: {
    marginTop: Spacing.xs,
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
  pressed: {
    opacity: 0.8,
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
});
