import { useLocalSearchParams, useRouter } from 'expo-router';
import Head from 'expo-router/head';
import { useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { DiscoveryPage, EmptyState, ResultsHeader } from '@/components/discovery/page';
import { CardGrid } from '@/components/organiser/card-grid';
import { OrganiserCard } from '@/components/organiser/organiser-card';
import { organiserHref } from '@/components/organiser/organiser-profile';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useDiscoverableOrganisers, usePublishedEventCounts } from '@/hooks/use-organisers';
import { useAuth } from '@/state/auth';
import { useSignInPrompt } from '@/state/discovery';

type Tab = 'events' | 'organisers';

/**
 * Hosting › Explore Events, the front page of hosting mode, in two tabs.
 *
 * Explore Events is where venue owners will find events that organisers have
 * posted while looking for a space; posting those does not exist yet, so for
 * now it is its empty state. Discover Organisers lists organisers who chose
 * to be found, so an owner can reach out before anyone is looking.
 *
 * The tab is in the address (?tab=organisers), so it survives a reload and
 * Back from an organiser's profile returns to it.
 */
export default function ExploreEventsScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ tab?: string }>();
  const tab: Tab = params.tab === 'organisers' ? 'organisers' : 'events';

  function selectTab(next: Tab) {
    router.setParams({ tab: next === 'organisers' ? 'organisers' : undefined });
  }

  return (
    <>
      <Head>
        <title>{tab === 'organisers' ? 'Discover organisers — Dibs' : 'Explore events — Dibs'}</title>
      </Head>

      <DiscoveryPage>
        <TabBar tab={tab} onSelect={selectTab} />
        {tab === 'organisers' ? <DiscoverOrganisers /> : <ExploreEvents />}
      </DiscoveryPage>
    </>
  );
}

const TABS: { key: Tab; label: string }[] = [
  { key: 'events', label: 'Explore Events' },
  { key: 'organisers', label: 'Discover Organisers' },
];

function TabBar({ tab, onSelect }: { tab: Tab; onSelect: (tab: Tab) => void }) {
  const { isPhone } = useDiscoveryLayout();
  return (
    <View role="tablist" aria-label="Explore" style={[styles.tabs, isPhone && styles.tabsPhone]}>
      {TABS.map(({ key, label }) => {
        const selected = key === tab;
        return (
          <Pressable
            key={key}
            role="tab"
            aria-selected={selected}
            onPress={() => onSelect(key)}
            style={styles.tab}>
            <Text style={[styles.tabText, isPhone && styles.tabTextPhone, selected && styles.tabTextActive]}>
              {label}
            </Text>
            <View style={[styles.tabLine, selected && styles.tabLineActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

function ExploreEvents() {
  return (
    <View role="tabpanel">
      <ResultsHeader
        level={1}
        title="Explore events"
        subtitle="Events looking for a venue in Philadelphia."
      />
      <EmptyState
        title="No events posted yet"
        body="When organisers post an event that needs a space, it will appear here so you can offer yours."
      />
    </View>
  );
}

/** Lower-case, accents folded, so "Cafe" finds "Café". */
function fold(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function DiscoverOrganisers() {
  const router = useRouter();
  const { user } = useAuth();
  const requestSignIn = useSignInPrompt();
  const { isPhone } = useDiscoveryLayout();
  const signedIn = Boolean(user);

  const { data: organisers, loading, error } = useDiscoverableOrganisers(signedIn);
  const { data: counts } = usePublishedEventCounts(signedIn);
  const [search, setSearch] = useState('');

  const others = useMemo(
    () => organisers.filter((profile) => profile.uid !== user?.uid),
    [organisers, user?.uid],
  );
  const results = useMemo(() => {
    const terms = fold(search).split(/\s+/).filter(Boolean);
    if (terms.length === 0) return others;
    return others.filter((profile) => {
      const haystack = fold(`${profile.name} ${profile.bio}`);
      return terms.every((term) => haystack.includes(term));
    });
  }, [others, search]);

  const searching = search.trim().length > 0;

  return (
    <View role="tabpanel">
      <ResultsHeader
        level={1}
        title="Discover organisers"
        subtitle="Discover event organisers and communities in Philadelphia. Connect with organisers whose events could be a great fit for your space."
        count={
          signedIn && !loading && others.length > 0
            ? `${results.length} organiser${results.length === 1 ? '' : 's'}`
            : ''
        }
        onClear={searching ? () => setSearch('') : undefined}
      />

      {!signedIn ? (
        <EmptyState
          title="Sign in to discover organisers"
          body="Organiser profiles are visible to people with a Dibs account."
          action="Sign in"
          onAction={() => requestSignIn({ title: 'Sign in to discover organisers' })}
        />
      ) : loading ? (
        <ActivityIndicator color={D.ink} style={styles.loading} />
      ) : error ? (
        <Text style={styles.error}>{error}</Text>
      ) : others.length === 0 ? (
        <EmptyState
          title="No organisers to discover yet"
          body="Organisers choose whether space owners can find them. As more turn this on, they’ll appear here — and you’ll still see who’s behind every event that’s posted."
          action="View your listings"
          onAction={() => router.navigate('/hosting/listings')}
        />
      ) : (
        <>
          <View style={[styles.search, isPhone && styles.searchPhone]}>
            <Text style={styles.searchGlyph} aria-hidden>
              ⌕
            </Text>
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Search by name or what they organise"
              placeholderTextColor="#8a8780"
              accessibilityLabel="Search organisers by name or bio"
              returnKeyType="search"
              enterKeyHint="search"
              autoCorrect={false}
              autoCapitalize="none"
              autoComplete="off"
              style={styles.searchInput}
            />
          </View>

          {results.length === 0 ? (
            <EmptyState
              title="No organisers match that search"
              body="Try a different word, like “supper club”, “workshop” or someone’s name."
              action="Clear search"
              onAction={() => setSearch('')}
            />
          ) : (
            <CardGrid
              items={results}
              keyOf={(profile) => profile.uid}
              accessibilityLabel="Organisers"
              maxColumns={3}
              renderItem={(profile, compact) => (
                <OrganiserCard
                  profile={profile}
                  eventCount={counts[profile.uid] ?? 0}
                  compact={compact}
                  onOpen={() => router.push(organiserHref('hosting', profile.uid))}
                />
              )}
            />
          )}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tabs: {
    flexDirection: 'row',
    gap: 28,
    marginBottom: 24,
    borderBottomWidth: 1,
    borderBottomColor: D.line,
  },
  tabsPhone: {
    gap: 20,
    marginBottom: 18,
  },
  tab: {
    paddingTop: 6,
    minHeight: 44,
    justifyContent: 'flex-end',
  },
  tabText: {
    fontFamily: DFonts.medium,
    fontSize: 16,
    lineHeight: 22,
    color: D.muted,
    paddingBottom: 10,
  },
  tabTextPhone: {
    fontSize: 15,
  },
  tabTextActive: {
    fontFamily: DFonts.semi,
    color: D.ink,
  },
  tabLine: {
    height: 2,
    marginBottom: -1,
    borderRadius: 2,
    backgroundColor: 'transparent',
  },
  tabLineActive: {
    backgroundColor: D.ink,
  },
  loading: {
    marginTop: 40,
  },
  error: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    color: '#b3261e',
  },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    maxWidth: 520,
    minHeight: 48,
    paddingHorizontal: 14,
    marginBottom: 24,
    borderRadius: 40,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
  },
  searchPhone: {
    maxWidth: '100%',
    marginBottom: 18,
  },
  searchGlyph: {
    fontSize: 20,
    lineHeight: 22,
    color: D.muted,
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    fontFamily: DFonts.regular,
    fontSize: 15,
    color: D.ink,
    outlineStyle: 'none',
  } as object,
});
