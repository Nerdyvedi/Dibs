import { useRouter, type Href } from 'expo-router';
import Head from 'expo-router/head';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, Text, View } from 'react-native';

import { BackLink } from '@/components/discovery/back-link';
import { DButton } from '@/components/discovery/buttons';
import { DiscoveryPage, EmptyState } from '@/components/discovery/page';
import type { SiteMode } from '@/components/discovery/site-header';
import { D, DFonts, useDiscoveryLayout } from '@/constants/discovery';
import { useMyListings } from '@/hooks/use-listings';
import { usePublishedEvents } from '@/hooks/use-organisers';
import { useUserProfile } from '@/hooks/use-user-profile';
import { useAuth } from '@/state/auth';
import { useNotify, useSignInPrompt } from '@/state/discovery';
import { DEFAULT_CITY } from '@/types';

import { CardGrid } from './card-grid';
import { ContactOrganiserDialog } from './contact-dialog';
import { EventCard } from './event-card';
import { OrganiserAvatar } from './organiser-avatar';

/** Where a profile is linked from, on each side of Dibs. */
export function organiserHref(mode: SiteMode, uid: string): Href {
  return mode === 'hosting' ? `/hosting/organisers/${uid}` : `/organisers/${uid}`;
}

/**
 * An event organiser's profile: who they are, what they run, and the events
 * they have published. The same page for everyone — the organiser looking at
 * their own sees an Edit button where a space owner sees Message.
 *
 * Only what the organiser chose to put on it is shown. Their email address,
 * favourites and invite-only events are never read here; optional fields that
 * are empty are left out rather than shown as blanks.
 */
export function OrganiserProfile({ uid, mode }: { uid: string; mode: SiteMode }) {
  const router = useRouter();
  const notify = useNotify();
  const requestSignIn = useSignInPrompt();
  const { user } = useAuth();
  const { isPhone } = useDiscoveryLayout();

  const signedIn = Boolean(user);
  const { data: profile, loading } = useUserProfile(signedIn ? uid : undefined);
  const { data: events, loading: eventsLoading } = usePublishedEvents(uid);
  const { data: myListings } = useMyListings(user?.uid);
  const [contacting, setContacting] = useState(false);

  const isOwn = user?.uid === uid;
  const fallbackHome: Href = mode === 'hosting' ? '/hosting?tab=organisers' : '/';
  const fallbackLabel = mode === 'hosting' ? 'Discover Organisers' : 'Explore';

  // Profiles are for people with an account; the events they publish are not.
  if (!signedIn) {
    return (
      <DiscoveryPage>
        <EmptyState
          title="Sign in to see this profile"
          body="Organiser profiles are visible to people with a Dibs account."
          action="Sign in"
          onAction={() => requestSignIn({ title: 'Sign in to see this profile' })}
        />
      </DiscoveryPage>
    );
  }

  if (loading) {
    return (
      <DiscoveryPage>
        <ActivityIndicator color={D.ink} style={styles.loading} />
      </DiscoveryPage>
    );
  }

  const name = profile?.name.trim() || (isOwn ? user?.displayName?.trim() : '') || '';
  if (!profile && !isOwn) {
    return (
      <DiscoveryPage>
        <BackLink fallback={fallbackHome} fallbackLabel={fallbackLabel} />
        <EmptyState
          title="This profile isn’t available"
          body="The account may have been deleted."
        />
      </DiscoveryPage>
    );
  }

  const displayName = name || 'Organiser';
  const city = profile?.city || DEFAULT_CITY;
  const instagram = profile?.instagram ?? '';
  // New profile enquiries need the organiser to have opted in and the viewer
  // to manage a space. The server checks both again.
  const canMessage = !isOwn && profile?.discoverable === true && myListings.length > 0;

  return (
    <>
      <Head>
        <title>{`${displayName} — Dibs`}</title>
      </Head>
      <DiscoveryPage>
        {isOwn ? null : <BackLink fallback={fallbackHome} fallbackLabel={fallbackLabel} />}

        <View style={[styles.header, isPhone && styles.headerPhone]}>
          <OrganiserAvatar name={displayName} photoUrl={profile?.photoUrl} size={isPhone ? 84 : 112} />
          <View style={[styles.identity, isPhone && styles.identityPhone]}>
            <Text role="heading" aria-level={1} style={[styles.name, isPhone && styles.namePhone]}>
              {displayName}
            </Text>
            <View style={[styles.facts, isPhone && styles.factsPhone]}>
              <Text style={styles.fact}>
                <Text aria-hidden>📍 </Text>
                {city}
              </Text>
              {instagram ? (
                <Pressable
                  accessibilityRole="link"
                  accessibilityLabel={`@${instagram} on Instagram`}
                  onPress={() => Linking.openURL(`https://instagram.com/${instagram}`)}
                  hitSlop={6}>
                  <Text style={[styles.fact, styles.instagram]}>@{instagram}</Text>
                </Pressable>
              ) : null}
            </View>
          </View>

          <View style={[styles.actions, isPhone && styles.actionsPhone]}>
            {isOwn ? (
              <DButton
                variant="secondary"
                label="Edit profile"
                onPress={() => router.push('/edit-profile')}
              />
            ) : canMessage ? (
              <DButton label={`Message ${displayName.split(/\s+/)[0]}`} onPress={() => setContacting(true)} />
            ) : null}
          </View>
        </View>

        {isOwn ? (
          <View style={styles.ownNote}>
            <Text style={styles.ownNoteText}>
              {profile?.discoverable
                ? 'Space owners can discover your profile and message you about hosting your events.'
                : 'Your profile is visible from your published events. Space owners can’t find it in Discover Organisers.'}
            </Text>
            <Pressable accessibilityRole="link" onPress={() => router.push('/edit-profile')} hitSlop={6}>
              <Text style={styles.ownNoteLink}>
                {profile?.discoverable ? 'Change' : 'Let space owners discover me'}
              </Text>
            </Pressable>
          </View>
        ) : null}

        {profile?.bio ? (
          <View style={styles.section}>
            <Text role="heading" aria-level={2} style={styles.sectionTitle}>
              About me
            </Text>
            <Text style={styles.bio}>{profile.bio}</Text>
          </View>
        ) : isOwn ? (
          <View style={styles.section}>
            <Text role="heading" aria-level={2} style={styles.sectionTitle}>
              About me
            </Text>
            <Text style={styles.placeholder}>
              Tell space owners about yourself, your community and the events you organise.{' '}
              <Text accessibilityRole="link" style={styles.inlineLink} onPress={() => router.push('/edit-profile')}>
                Add a bio
              </Text>
            </Text>
          </View>
        ) : null}

        <View style={styles.section}>
          <Text role="heading" aria-level={2} style={styles.sectionTitle}>
            Events posted
            {events.length > 0 ? <Text style={styles.count}>  {events.length}</Text> : null}
          </Text>
          {eventsLoading ? (
            <ActivityIndicator color={D.ink} style={styles.eventsLoading} />
          ) : events.length === 0 ? (
            <Text style={styles.placeholder}>
              {isOwn
                ? 'Public events you publish will appear here.'
                : `${displayName.split(/\s+/)[0]} hasn’t published any events yet.`}
            </Text>
          ) : (
            <CardGrid
              items={events}
              keyOf={(event) => event.id}
              accessibilityLabel={`Events by ${displayName}`}
              maxColumns={3}
              minColumns={2}
              renderItem={(event, compact) => (
                <EventCard
                  event={event}
                  compact={compact}
                  onOpen={() => router.push(`/event/${event.id}`)}
                />
              )}
            />
          )}
        </View>
      </DiscoveryPage>

      {canMessage && contacting ? (
        <ContactOrganiserDialog
          visible
          onClose={() => setContacting(false)}
          organiser={{ uid, name: displayName }}
          listings={myListings}
          onSent={(threadId) => {
            setContacting(false);
            notify('Message sent');
            router.push(`/thread/${threadId}`);
          }}
        />
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  loading: {
    marginTop: 80,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 28,
    paddingTop: 8,
    paddingBottom: 28,
    borderBottomWidth: 1,
    borderBottomColor: D.line,
  },
  headerPhone: {
    flexDirection: 'column',
    alignItems: 'flex-start',
    gap: 16,
    paddingBottom: 22,
  },
  identity: {
    flex: 1,
    minWidth: 0,
    gap: 8,
  },
  identityPhone: {
    flex: 0,
    alignSelf: 'stretch',
  },
  name: {
    fontFamily: DFonts.bold,
    fontSize: 34,
    lineHeight: 40,
    letterSpacing: -1.2,
    color: D.ink,
  },
  namePhone: {
    fontSize: 26,
    lineHeight: 32,
    letterSpacing: -0.8,
  },
  facts: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 18,
    rowGap: 4,
  },
  factsPhone: {
    columnGap: 14,
  },
  fact: {
    fontFamily: DFonts.medium,
    fontSize: 15,
    lineHeight: 21,
    color: D.muted,
  },
  instagram: {
    color: D.ink,
    fontFamily: DFonts.semi,
  },
  actions: {
    flexShrink: 0,
  },
  actionsPhone: {
    alignSelf: 'stretch',
  },
  ownNote: {
    marginTop: 20,
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: 12,
    rowGap: 4,
    padding: 14,
    borderRadius: 12,
    backgroundColor: D.hero,
  },
  ownNoteText: {
    flexShrink: 1,
    fontFamily: DFonts.regular,
    fontSize: 14,
    lineHeight: 20,
    color: D.warmMuted,
  },
  ownNoteLink: {
    textDecorationLine: 'underline',
    fontFamily: DFonts.semi,
    fontSize: 14,
    lineHeight: 20,
    color: D.ink,
  },
  section: {
    marginTop: 32,
    maxWidth: 1100,
  },
  sectionTitle: {
    fontFamily: DFonts.bold,
    fontSize: 21,
    lineHeight: 27,
    letterSpacing: -0.5,
    color: D.ink,
    marginBottom: 14,
  },
  count: {
    fontFamily: DFonts.semi,
    fontSize: 15,
    color: D.muted,
    letterSpacing: 0,
  },
  bio: {
    maxWidth: 720,
    fontFamily: DFonts.regular,
    fontSize: 16,
    lineHeight: 25,
    color: D.body,
  },
  placeholder: {
    maxWidth: 720,
    fontFamily: DFonts.regular,
    fontSize: 15,
    lineHeight: 22,
    color: D.muted,
  },
  inlineLink: {
    fontFamily: DFonts.semi,
    color: D.ink,
    textDecorationLine: 'underline',
  },
  eventsLoading: {
    alignSelf: 'flex-start',
    marginTop: 8,
  },
});
