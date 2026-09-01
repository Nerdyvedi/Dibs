import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, StyleSheet, View } from 'react-native';

import { ThreadRow } from '@/components/thread-row';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Radii, Spacing, hardShadow } from '@/constants/theme';
import { THREADS } from '@/data/mock';

type Filter = 'all' | 'pending' | 'approved';

const FILTERS: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
];

export default function MessagesScreen() {
  const router = useRouter();
  const [filter, setFilter] = useState<Filter>('all');

  const threads = useMemo(() => {
    if (filter === 'all') return THREADS;
    // "Pending" covers anything still awaiting an owner's decision.
    if (filter === 'pending') {
      return THREADS.filter((thread) => thread.status === 'pending' || thread.status === 'new');
    }
    return THREADS.filter((thread) => thread.status === 'approved');
  }, [filter]);

  const newCount = THREADS.filter((thread) => thread.status === 'new').length;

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

      <View style={styles.listWrapper}>
        <FlatList
          data={threads}
          keyExtractor={(thread) => thread.id}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => (
            <ThreadRow thread={item} onPress={() => router.push(`/thread/${item.id}`)} />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Text variant="caption">Nothing here yet.</Text>
            </View>
          }
        />
      </View>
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
  empty: {
    padding: Spacing.xl,
    alignItems: 'center',
  },
});
