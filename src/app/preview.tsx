import { Stack } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';

import { RequestCard } from '@/components/request-card';
import { SpaceCard } from '@/components/space-card';
import { ThreadConversationView } from '@/components/thread-conversation';
import { ThreadRow } from '@/components/thread-row';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { SPACES } from '@/data/mock';
import { useIsWide } from '@/hooks/use-breakpoint';
import type { Message, Space, SpaceRequest, Thread } from '@/types';

/**
 * Side-by-side view of the same conversation from both roles, rendered from
 * fixtures with no auth and no Firestore.
 *
 * It exists so the two perspectives can be compared without juggling two
 * signed-in accounts, and it uses the real components — the conversation view
 * here is the same one the app renders — so what you see is what ships.
 */

const ORGANIZER_UID = 'preview-organizer';
const HOST_UID = 'preview-host';

const previewSpace: Space = {
  ...SPACES[0],
  categories: SPACES[0].categories ?? [SPACES[0].category],
  ownerId: HOST_UID,
  photos: [],
  bookedDates: [],
};

const previewRequest: SpaceRequest = {
  id: 'preview-request',
  title: 'Book Club — Women in Translation',
  description:
    'Monthly book club focused on works by women in translation. We’re 18–22 people, very chill, BYO drinks.',
  headcount: '~20 people',
  date: 'Sat March 22',
  time: '6:30 – 9pm',
  ticketPrice: '$25/ticket',
  status: 'pending',
};

const previewThread: Thread = {
  id: 'preview-thread',
  origin: 'request',
  spaceId: previewSpace.id,
  spaceName: previewSpace.name,
  spaceEmoji: previewSpace.emoji,
  organizerId: ORGANIZER_UID,
  organizerName: 'Maya',
  ownerId: HOST_UID,
  ownerName: previewSpace.owner.name,
  participantIds: [ORGANIZER_UID, HOST_UID],
  status: 'pending',
  request: previewRequest,
  lastMessage: 'That works perfectly! We close at 6 so we can clear the floor.',
  updatedAt: new Date(),
};

const approvedThread: Thread = {
  ...previewThread,
  id: 'preview-thread-approved',
  status: 'approved',
  request: { ...previewRequest, status: 'approved' },
  address: '4823 Baltimore Ave · Corner entrance, ring the bell after close.',
};

const previewMessages: Message[] = [
  {
    id: 'm1',
    body: 'Hi Sofia! Love the space — would a Saturday evening work for a book club?',
    authorId: ORGANIZER_UID,
    authorName: 'Maya',
    sentAt: new Date(),
  },
  {
    id: 'm2',
    body: 'We’d be happy to host that. What date were you thinking?',
    authorId: HOST_UID,
    authorName: previewSpace.owner.name,
    sentAt: new Date(),
  },
  {
    id: 'm3',
    body: 'Saturday the 22nd, 6:30–9pm. Would that work?',
    authorId: ORGANIZER_UID,
    authorName: 'Maya',
    sentAt: new Date(),
  },
];

const noop = () => {};

export default function PreviewScreen() {
  const isWide = useIsWide();

  return (
    <Screen scroll contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Both sides' }} />

      <Text variant="display">Both sides ✦</Text>
      <Text variant="caption" style={styles.subtitle}>
        The same request seen by each role. Fixture data — nothing here touches Firestore.
      </Text>

      <View style={isWide ? styles.columns : undefined}>
        <Panel title="👤 Organizer — Maya" caption="Sent the request, waiting on a reply">
          <ThreadConversationView
            thread={previewThread}
            messages={previewMessages}
            uid={ORGANIZER_UID}
            onSend={noop}
            onApprove={noop}
            onDecline={noop}
          />
        </Panel>

        <Panel title="🏠 Host — Sofia" caption="Same thread, with the decision controls">
          <ThreadConversationView
            thread={previewThread}
            messages={previewMessages}
            uid={HOST_UID}
            onSend={noop}
            onApprove={noop}
            onDecline={noop}
          />
        </Panel>
      </View>

      <Text variant="eyebrow" style={styles.sectionLabel}>
        After the host approves
      </Text>
      <Text variant="caption" style={styles.subtitle}>
        The street address is copied onto the thread. Before this moment the organizer only ever
        saw “{previewSpace.neighbourhood}, {previewSpace.city}”.
      </Text>
      <View style={styles.panel}>
        <View style={styles.panelBody}>
          <ThreadConversationView
            thread={approvedThread}
            messages={previewMessages}
            uid={ORGANIZER_UID}
            onSend={noop}
            onApprove={noop}
            onDecline={noop}
          />
        </View>
      </View>

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Inbox rows
      </Text>
      <View style={styles.rows}>
        <ThreadRow thread={previewThread} uid={ORGANIZER_UID} />
        <ThreadRow thread={{ ...previewThread, status: 'new' }} uid={HOST_UID} />
        <ThreadRow thread={approvedThread} uid={HOST_UID} selected />
      </View>

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Request card
      </Text>
      <RequestCard request={previewRequest} />

      <Text variant="eyebrow" style={styles.sectionLabel}>
        Listing cards
      </Text>
      <View style={styles.cards}>
        {SPACES.slice(0, 3).map((space, index) => (
          <View key={space.id} style={styles.card}>
            <SpaceCard
              space={{
                ...space,
                categories: space.categories ?? [space.category],
                // One confirmed card, so both badge states are on the page.
                ...(index === 0 ? { ownerConfirmedAt: '2026-11-01T00:00:00.000Z' } : {}),
                ownerId: HOST_UID,
                photos: [],
                bookedDates: [],
              }}
            />
          </View>
        ))}
      </View>

      <View style={styles.footer} />
    </Screen>
  );
}

function Panel({
  title,
  caption,
  children,
}: {
  title: string;
  caption: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.panelWrapper}>
      <Text variant="heading">{title}</Text>
      <Text variant="caption" style={styles.panelCaption}>
        {caption}
      </Text>
      <View style={styles.panel}>
        <View style={styles.panelBody}>{children}</View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  columns: {
    flexDirection: 'row',
    gap: Spacing.lg,
    marginTop: Spacing.lg,
  },
  panelWrapper: {
    flex: 1,
    marginTop: Spacing.lg,
  },
  panelCaption: {
    marginBottom: Spacing.sm,
  },
  panel: {
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    backgroundColor: Colors.background,
    overflow: 'hidden',
    marginTop: Spacing.sm,
    ...hardShadow(4),
  },
  panelBody: {
    height: 560,
    paddingTop: Spacing.md,
  },
  sectionLabel: {
    marginTop: Spacing.xxl,
    marginBottom: Spacing.sm,
  },
  rows: {
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    ...hardShadow(4),
  },
  cards: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.lg,
  },
  card: {
    flexGrow: 1,
    flexBasis: 280,
  },
  footer: {
    height: Spacing.xxxl,
  },
});
