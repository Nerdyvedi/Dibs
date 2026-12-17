import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { ThreadConversation } from '@/components/thread-conversation';
import { ThreadRow } from '@/components/thread-row';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';
import { useExploreReset } from '@/state/discovery';

type Filter = 'all' | 'pending' | 'approved';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
];

export default function MessagesScreen() {
  const router = useRouter();
  const isWide = useIsWide();
  const { user } = useAuth();
  const { resetExplore } = useExploreReset();
  const [filter, setFilter] = useState<Filter>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: everyThread, loading, error } = useThreads(user?.uid);

  // Requests for spaces this account hosts live in the hosting area instead,
  // so the two roles never share one inbox.
  const allThreads = useMemo(
    () => everyThread.filter((thread) => thread.organizerId === user?.uid),
    [everyThread, user?.uid],
  );

  const threads = useMemo(() => {
    if (filter === 'all') return allThreads;
    // "Pending" covers anything still awaiting the host's decision.
    if (filter === 'pending') {
      return allThreads.filter(
        (thread) => thread.status === 'pending' || thread.status === 'new',
      );
    }
    return allThreads.filter((thread) => thread.status === 'approved');
  }, [allThreads, filter]);

  const newCount = allThreads.filter((thread) => thread.status === 'new').length;
  // On desktop something is always open in the reading pane; fall back to the
  // first thread in the current filter when the selection isn't in it.
  const openThread = threads.find((thread) => thread.id === selectedId) ?? threads[0];

  function openThreadById(id: string) {
    if (isWide) {
      setSelectedId(id);
    } else {
      router.push(`/thread/${id}`);
    }
  }

  const emptyState = (
    <View style={styles.empty}>
      {loading ? (
        <ActivityIndicator color={Colors.ink} />
      ) : (
        <Text variant="caption" color={error ? Colors.eyebrow : Colors.inkMuted}>
          {error ?? 'No conversations yet. Request a space and it shows up here.'}
        </Text>
      )}
    </View>
  );

  // No conversations at all — the case for everyone today, since none of the
  // listed venues has joined Dibs and only a venue that has can be messaged.
  if (!loading && !error && allThreads.length === 0) {
    return (
      <DiscoveryPage>
        <ResultsHeader
          level={1}
          title="Messages"
          subtitle="Your conversations with venues."
        />
        <EmptyState
          title="No messages yet"
          body="You can start a conversation when a venue joins Dibs and claims its listing. Until then, use the contact details on each venue."
          action="Explore spaces"
          onAction={() => {
            resetExplore();
            router.navigate('/');
          }}
        />
      </DiscoveryPage>
    );
  }

  const list = (
    <View style={[styles.listWrapper, isWide && styles.listWrapperWide]}>
      <FlatList
        data={threads}
        keyExtractor={(thread) => thread.id}
        showsVerticalScrollIndicator={false}
        extraData={openThread?.id}
        renderItem={({ item }) => (
          <ThreadRow
            thread={item}
            uid={user?.uid ?? ''}
            selected={isWide && item.id === openThread?.id}
            onPress={() => openThreadById(item.id)}
          />
        )}
        ListEmptyComponent={emptyState}
      />
    </View>
  );

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="display">Messages</Text>
        <Text variant="caption" style={styles.subtitle}>
          {newCount} new connection{newCount === 1 ? '' : 's'}
        </Text>
        <View style={styles.filters}>
          {FILTERS.map(({ value, label }) => (
            <Pill
              key={value}
              label={label}
              selected={filter === value}
              onPress={() => setFilter(value)}
            />
          ))}
        </View>
      </View>

      {isWide ? (
        <View style={styles.columns}>
          {list}
          <View style={styles.reader}>
            {openThread ? (
              <ThreadConversation key={openThread.id} threadId={openThread.id} />
            ) : (
              <View style={styles.empty}>
                <Text variant="caption">Pick a conversation to read it here.</Text>
              </View>
            )}
          </View>
        </View>
      ) : (
        list
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  subtitle: {
    marginTop: Spacing.xs,
  },
  filters: {
    flexDirection: 'row',
    gap: Spacing.sm,
    paddingTop: Spacing.lg,
  },
  columns: {
    flex: 1,
    flexDirection: 'row',
    gap: Spacing.lg,
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  listWrapper: {
    flex: 1,
    marginHorizontal: Spacing.lg,
    marginBottom: Spacing.lg,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    backgroundColor: Colors.surface,
    overflow: 'hidden',
    ...hardShadow(4),
  },
  listWrapperWide: {
    // flexBasis rather than flex/width: in a row, a flex-basis of 0 next to a
    // growing sibling collapses this column to nothing regardless of width.
    flexGrow: 0,
    flexShrink: 0,
    flexBasis: 320,
    marginHorizontal: 0,
    marginBottom: 0,
  },
  reader: {
    flex: 1,
    paddingTop: Spacing.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    borderRadius: Radii.lg,
    backgroundColor: Colors.background,
    overflow: 'hidden',
    ...hardShadow(4),
  },
  empty: {
    flex: 1,
    padding: Spacing.xl,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
