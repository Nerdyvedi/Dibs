import { useRouter } from 'expo-router';
import { ActivityIndicator, FlatList, StyleSheet, View } from 'react-native';

import { SpaceCard } from '@/components/space-card';
import { Button } from '@/components/ui/button';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { useGridColumns } from '@/hooks/use-breakpoint';
import { useMySpaces } from '@/hooks/use-spaces';
import { useAuth } from '@/state/auth';

export default function HostListingsScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const columns = useGridColumns();
  const { data: listings, loading, error } = useMySpaces(user?.uid);

  return (
    <Screen>
      <FlatList
        data={listings}
        keyExtractor={(space) => space.id}
        key={`columns-${columns}`}
        numColumns={columns}
        columnWrapperStyle={columns > 1 ? styles.row : undefined}
        contentContainerStyle={styles.list}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={
          <View style={styles.header}>
            <Text variant="display">Your listings</Text>
            <Text variant="caption" style={styles.subtitle}>
              Tap one to edit what organizers see.
            </Text>
            <Button
              label="+ List a space"
              style={styles.add}
              onPress={() => router.push('/list-your-space')}
            />
          </View>
        }
        renderItem={({ item }) => (
          <View style={columns > 1 ? styles.gridItem : undefined}>
            <SpaceCard space={item} onPress={() => router.push(`/host/listing/${item.id}`)} />
          </View>
        )}
        ItemSeparatorComponent={() => <View style={styles.separator} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            {loading ? (
              <ActivityIndicator color={Colors.ink} />
            ) : (
              <Text variant="body" color={error ? Colors.eyebrow : Colors.inkMuted}>
                {error ?? 'No spaces listed yet.'}
              </Text>
            )}
          </View>
        }
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { paddingHorizontal: Spacing.lg, paddingBottom: Spacing.xxxl },
  header: { paddingTop: Spacing.lg, paddingBottom: Spacing.lg },
  subtitle: { marginTop: Spacing.xs },
  add: { marginTop: Spacing.lg, alignSelf: 'flex-start' },
  separator: { height: Spacing.lg },
  row: { gap: Spacing.lg },
  gridItem: { flex: 1 },
  empty: { paddingVertical: Spacing.xxl, alignItems: 'center' },
});
