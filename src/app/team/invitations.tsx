import { Stack } from 'expo-router';
import { useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { PageNav } from '@/components/page-nav';
import { TeamGate } from '@/components/team-gate';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { VENUES, venuePhoto } from '@/data/venues';
import { useInvitations, useVenues } from '@/hooks/use-listings';
import { invitationLink } from '@/lib/invite-model';
import type { Invitation } from '@/lib/listings';
import {
  createInvitation,
  regenerateInvitation,
  revokeInvitation,
  type InvitationSeed,
} from '@/lib/onboarding';
import { isPlausibleEmail } from '@/lib/sign-in-link';
import type { Venue } from '@/lib/venues';

/**
 * The team's tool for inviting venue owners: pick an unclaimed space, enter
 * the owner's address, and copy the link to send them. Invitations can be
 * revoked or regenerated, and each shows where it stands.
 *
 * TeamGate is presentation only. The invitation functions check the admin
 * claim themselves, and the rules let only the team read invitations.
 */
export default function InvitationsScreen() {
  return (
    <Screen scroll contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Venue invitations' }} />
      <PageNav />
      <Text variant="display">Venue invitations</Text>
      <TeamGate>{() => <Invitations />}</TeamGate>
    </Screen>
  );
}

type Status = 'pending' | 'expired' | 'revoked' | 'redeemed';

function statusOf(invitation: Invitation, now: number): Status {
  if (invitation.status === 'redeemed') return 'redeemed';
  if (invitation.status === 'revoked') return 'revoked';
  if (invitation.expiresAt && invitation.expiresAt.getTime() <= now) return 'expired';
  return 'pending';
}

const STATUS_LABEL: Record<Status, string> = {
  pending: 'Waiting to be claimed',
  expired: 'Expired',
  revoked: 'Revoked',
  redeemed: 'Claimed',
};

const STATUS_COLOR: Record<Status, string> = {
  pending: Colors.ink,
  expired: Colors.inkMuted,
  revoked: Colors.inkMuted,
  redeemed: '#1f7a4d',
};

function origin(): string {
  return typeof window !== 'undefined' && window.location
    ? window.location.origin
    : 'https://godibz.com';
}

/** The listing as Dibs has it, to start the owner's own copy from. */
function seedFor(venue: Venue): InvitationSeed {
  return {
    name: venue.name,
    displayType: venue.display_type || venue.type,
    neighborhood: venue.neighborhood,
    purposeSummary: venue.purpose_summary,
    description: venue.detail,
    address: venue.address,
    capacity: venue.capacity ?? '',
    phone: venue.phone ?? '',
    email: venue.contact && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(venue.contact) ? venue.contact : '',
    website: venue.website,
    eventUses: venue.advertised_event_uses,
    hasReferencePhoto: Boolean(venuePhoto(venue.id)),
  };
}

async function copy(text: string): Promise<boolean> {
  if (Platform.OS === 'web' && typeof navigator !== 'undefined' && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      return false;
    }
  }
  return false;
}

function Invitations() {
  const { data: invitations, loading, error } = useInvitations(true);
  const venues = useVenues();
  // When the page opened: close enough for "expired" on a page someone
  // has open for minutes, and stable between renders.
  const [now] = useState(() => Date.now());

  const claimedIds = useMemo(
    () => new Set(venues.filter((venue) => venue.claim_status === 'claimed').map((v) => v.id)),
    [venues],
  );
  const liveIds = useMemo(
    () => new Set(invitations.filter((i) => statusOf(i, now) === 'pending').map((i) => i.venueId)),
    [invitations, now],
  );
  const invitable = VENUES.filter((venue) => !claimedIds.has(venue.id) && !liveIds.has(venue.id));
  // Links that still open an invitation. The new-invitation panel hides its
  // link as soon as that invitation is revoked or replaced, so nobody copies
  // a dead one.
  const liveTokens = useMemo(
    () =>
      new Set(
        invitations
          .filter((i) => statusOf(i, now) === 'pending' && i.token)
          .map((i) => i.token as string),
      ),
    [invitations, now],
  );

  return (
    <View style={styles.stack}>
      <NewInvitation venues={invitable} liveTokens={liveTokens} />

      <Text variant="heading" style={styles.heading}>
        All invitations
      </Text>
      {loading ? (
        <Text variant="body" color={Colors.inkMuted}>
          Loading…
        </Text>
      ) : error ? (
        <Text variant="body" color={Colors.eyebrow}>
          {error}
        </Text>
      ) : invitations.length === 0 ? (
        <Text variant="body" color={Colors.inkMuted}>
          No invitations yet.
        </Text>
      ) : (
        invitations.map((invitation) => (
          <InvitationRow
            key={invitation.id}
            invitation={invitation}
            status={statusOf(invitation, now)}
          />
        ))
      )}
    </View>
  );
}

function NewInvitation({ venues, liveTokens }: { venues: Venue[]; liveTokens: Set<string> }) {
  const [venueId, setVenueId] = useState<string | null>(null);
  const [email, setEmail] = useState('');
  const [days, setDays] = useState('30');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);
  // Until the list catches up with the new invitation, trust the server's
  // answer; after that, show the link only while it still works.
  const [seen, setSeen] = useState(false);
  if (created && !seen && liveTokens.has(created)) setSeen(true);
  const link =
    created && (!seen || liveTokens.has(created)) ? invitationLink(origin(), created) : null;

  const venue = venues.find((v) => v.id === venueId) ?? null;

  async function generate() {
    setMessage(null);
    setCreated(null);
    setSeen(false);
    if (!venue) return setMessage('Choose a space.');
    if (!isPlausibleEmail(email)) return setMessage('Enter the owner’s email address.');
    const expiresInDays = Number(days);
    if (!Number.isInteger(expiresInDays) || expiresInDays < 1 || expiresInDays > 90) {
      return setMessage('Expiry must be a whole number of days, 1–90.');
    }
    setBusy(true);
    try {
      const { token } = await createInvitation({
        venueId: venue.id,
        email: email.trim(),
        seed: seedFor(venue),
        expiresInDays,
      });
      setCreated(token);
      setVenueId(null);
      setEmail('');
    } catch (createError) {
      setMessage(
        createError instanceof Error ? createError.message : 'Couldn’t create the invitation.',
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <Text variant="heading">New invitation</Text>
      <Text variant="caption">Unclaimed spaces without a live invitation.</Text>
      {venues.length === 0 ? (
        <Text variant="body" color={Colors.inkMuted}>
          Every space is claimed or already invited.
        </Text>
      ) : (
        <View style={styles.pills}>
          {venues.map((v) => (
            <Pill
              key={v.id}
              label={v.name}
              selected={v.id === venueId}
              onPress={() => setVenueId(v.id)}
            />
          ))}
        </View>
      )}
      <Text variant="bodyStrong">Owner’s email</Text>
      <TextInput
        value={email}
        onChangeText={setEmail}
        placeholder="owner@venue.com"
        accessibilityLabel="Owner’s email"
        autoCapitalize="none"
        autoCorrect={false}
        inputMode="email"
        style={styles.input}
      />
      <Text variant="bodyStrong">Expires after (days)</Text>
      <TextInput
        value={days}
        onChangeText={setDays}
        accessibilityLabel="Expires after, in days"
        inputMode="numeric"
        style={[styles.input, styles.shortInput]}
      />
      <Action
        label={busy ? 'Generating…' : 'Generate invitation link'}
        onPress={generate}
        disabled={busy}
        primary
      />
      {message ? (
        <Text variant="body" color={Colors.eyebrow} role="alert">
          {message}
        </Text>
      ) : null}
      {link ? (
        <LinkBox
          link={link}
          note="Send this link to the owner. It is the only key to the invitation."
        />
      ) : null}
    </Card>
  );
}

function InvitationRow({ invitation, status }: { invitation: Invitation; status: Status }) {
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const live = status === 'pending';
  const date = (d: Date | null) =>
    d ? d.toLocaleDateString('en-GB', { dateStyle: 'medium' }) : '—';

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setMessage(null);
    try {
      await work();
    } catch (runError) {
      setMessage(runError instanceof Error ? runError.message : 'That didn’t work.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <View style={styles.rowTop}>
        <Text variant="heading">{invitation.venueName}</Text>
        <Text variant="bodyStrong" color={STATUS_COLOR[status]}>
          {STATUS_LABEL[status]}
        </Text>
      </View>
      <Text variant="caption">
        To {invitation.email} · created {date(invitation.createdAt)}
        {status === 'redeemed'
          ? ` · claimed ${date(invitation.redeemedAt)}`
          : status === 'revoked'
            ? ` · revoked ${date(invitation.revokedAt)}${invitation.supersededBy ? ' (replaced)' : ''}`
            : ` · expires ${date(invitation.expiresAt)}`}
      </Text>
      {live && invitation.token ? (
        <LinkBox link={invitationLink(origin(), invitation.token)} />
      ) : null}
      {invitation.supersededBy ? (
        <Text variant="body" color={Colors.inkMuted}>
          This link no longer works. Its replacement is listed above.
        </Text>
      ) : null}
      {status !== 'redeemed' && !invitation.supersededBy ? (
        <View style={styles.actions}>
          <Action
            label="Regenerate link"
            disabled={busy}
            onPress={() => run(() => regenerateInvitation(invitation.id).then(() => undefined))}
          />
          {live ? (
            <Action
              label="Revoke"
              disabled={busy}
              onPress={() => run(() => revokeInvitation(invitation.id).then(() => undefined))}
            />
          ) : null}
        </View>
      ) : null}
      {message ? (
        <Text variant="body" color={Colors.eyebrow} role="alert">
          {message}
        </Text>
      ) : null}
    </Card>
  );
}

function LinkBox({ link, note }: { link: string; note?: string }) {
  const [copied, setCopied] = useState<'yes' | 'no' | null>(null);
  return (
    <View style={styles.linkBox}>
      {note ? <Text variant="caption">{note}</Text> : null}
      <Text variant="body" selectable style={styles.link}>
        {link}
      </Text>
      <Action
        label={
          copied === 'yes'
            ? 'Copied'
            : copied === 'no'
              ? 'Select and copy the link above'
              : 'Copy link'
        }
        onPress={async () => setCopied((await copy(link)) ? 'yes' : 'no')}
      />
    </View>
  );
}

function Action({
  label,
  onPress,
  disabled,
  primary,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: Boolean(disabled) }}
      disabled={disabled}
      onPress={onPress}
      style={[styles.action, primary && styles.actionPrimary, disabled && styles.disabled]}>
      <Text variant="bodyStrong" color={primary ? '#fff' : Colors.ink}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  stack: {
    gap: Spacing.md,
    paddingBottom: Spacing.xxl,
  },
  heading: {
    marginTop: Spacing.lg,
  },
  card: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  input: {
    minHeight: 44,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#dcdbd9',
    backgroundColor: '#fff',
    fontSize: 16,
    color: Colors.ink,
  },
  shortInput: {
    width: 100,
  },
  rowTop: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.sm,
  },
  linkBox: {
    gap: Spacing.xs,
    padding: Spacing.md,
    borderRadius: 8,
    backgroundColor: Colors.background,
  },
  link: {
    fontFamily: Platform.select({ web: 'monospace', default: undefined }),
    fontSize: 13,
  },
  actions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  action: {
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: Colors.ink,
    backgroundColor: '#fff',
  },
  actionPrimary: {
    backgroundColor: Colors.ink,
  },
  disabled: {
    opacity: 0.5,
  },
});
