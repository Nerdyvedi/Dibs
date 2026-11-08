import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { ThreadConversation } from '@/components/thread-conversation';
import { ThreadRow } from '@/components/thread-row';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { useIsWide } from '@/hooks/use-breakpoint';
import { useThreads } from '@/hooks/use-threads';
import { useAuth } from '@/state/auth';

type Filter = 'waiting' | 'approved' | 'all';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'waiting', label: 'Needs a decision' },
  { value: 'approved', label: 'Approved' },
  { value: 'all', label: 'All' },
];

/**
 * The host's inbox. Same threads collection as the organizer's, filtered to
 * the conversations where this account owns the space — and defaulting to the
 * ones still waiting on them, since that is the host's actual job here.
 */
export default function HostMessagesScreen() {
  const router = useRouter();
  const isWide = useIsWide();
  const { user } = useAuth();
  const [filter, setFilter] = useState<Filter>('waiting');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const { data: allThreads, loading, error } = useThreads(user?.uid);
  const asHost = useMemo(
    () => allThreads.filter((thread) => thread.ownerId === user?.uid),
    [allThreads, user?.uid],
  );

  const threads = useMemo(() => {
    if (filter === 'all') return asHost;
    if (filter === 'approved') return asHost.filter((thread) => thread.status === 'approved');
    return asHost.filter(
      (thread) => thread.status === 'new' || thread.status === 'pending',
    );
  }, [asHost, filter]);

  const openThread = threads.find((thread) => thread.id === selectedId) ?? threads[0];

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
            onPress={() =>
              isWide ? setSelectedId(item.id) : router.push(`/thread/${item.id}`)
            }
          />
        )}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="caption" color={error ? Colors.eyebrow : Colors.inkMuted}>
                {error ?? 'No requests here yet.'}
              </Text>
            )}
          </View>
        }
      />
    </View>
  );

  return (
    <Screen>
      <View style={styles.header}>
        <Text variant="display">Requests</Text>
        <Text variant="caption" style={styles.subtitle}>
          Organizers asking to use your spaces.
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
                <Text variant="caption">Pick a request to read it here.</Text>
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
  header: { paddingHorizontal: Spacing.lg, paddingTop: Spacing.lg, paddingBottom: Spacing.lg },
  subtitle: { marginTop: Spacing.xs },
  filters: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, paddingTop: Spacing.lg },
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
  empty: { flex: 1, padding: Spacing.xl, alignItems: 'center', justifyContent: 'center' },
});
