import { useRouter } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text as RNText, View } from 'react-native';

import { Art, ArtMaxWidth, ArtRadii, ArtSpacing } from '@/constants/artful';
import { Fonts } from '@/constants/theme';
import { useBidderQueue } from '@/hooks/use-bidder';
import { useLots } from '@/hooks/use-lots';
import { decideBidder } from '@/lib/bidders';
import { updateLotState } from '@/lib/lots';
import { PROFILE } from '@/data/mock';
import { formatCents } from '@/lib/money';
import { useAuth } from '@/state/auth';

/**
 * The approval desk.
 *
 * Two queues, because the spec has two manual gates: listings we have
 * not looked at, and people who want to bid. Both are deliberately
 * human for the beta — the point is to find out whether anybody bids,
 * not to automate a judgement nobody has made yet.
 *
 * There is no route guard here beyond the rules. A curious visitor can
 * open this page and will see two empty lists and get an error on every
 * button, because `isAdmin()` in firestore.rules is the only thing that
 * actually decides. A client-side check would be decoration; this way
 * the authority lives in one place.
 */
export default function AdminScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const { data: waiting, error: bidderError } = useBidderQueue('requested', user != null);
  const { data: lots } = useLots(PROFILE.city);
  const pending = lots.filter((lot) => lot.state === 'pending');

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}>
      <Pressable accessibilityRole="button" hitSlop={8} onPress={() => router.replace('/')}>
        <RNText style={styles.back}>← Back</RNText>
      </Pressable>

      <RNText style={styles.title}>Approvals</RNText>
      <RNText style={styles.body}>
        Nothing here is automated yet, on purpose. Every listing and every bidder is a decision
        somebody makes.
      </RNText>

      <Section title={`Listings waiting (${pending.length})`}>
        {pending.length === 0 ? (
          <RNText style={styles.muted}>Nothing waiting.</RNText>
        ) : (
          pending.map((lot) => (
            <Row
              key={lot.id}
              heading={lot.title}
              lines={[
                lot.artistName,
                [lot.medium, lot.dimensions].filter(Boolean).join(' · '),
                `Starting at ${formatCents(lot.startingCents)}`,
              ]}
              onOpen={() => router.push(`/lot/${lot.id}`)}
              actions={[
                { label: 'Approve', run: () => updateLotState(lot.id, 'live') },
                { label: 'Reject', run: () => updateLotState(lot.id, 'rejected'), quiet: true },
              ]}
            />
          ))
        )}
      </Section>

      <Section title={`Bidders waiting (${waiting.length})`}>
        {bidderError ? (
          <RNText style={styles.problem}>
            {bidderError} — this list is readable only by an admin, so if that is you, your uid
            needs to be in isAdmin() in firestore.rules.
          </RNText>
        ) : waiting.length === 0 ? (
          <RNText style={styles.muted}>Nobody waiting.</RNText>
        ) : (
          waiting.map((application) => (
            <Row
              key={application.uid}
              heading={application.name}
              lines={[
                application.email,
                application.phone,
                application.requestedAt
                  ? `Asked ${application.requestedAt.toLocaleString()}`
                  : 'Just now',
              ]}
              actions={[
                { label: 'Approve', run: () => decideBidder(application.uid, 'approved') },
                {
                  label: 'Decline',
                  run: () => decideBidder(application.uid, 'declined'),
                  quiet: true,
                },
              ]}
            />
          ))
        )}
      </Section>
    </ScrollView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <RNText style={styles.sectionTitle}>{title}</RNText>
      <View style={styles.rows}>{children}</View>
    </View>
  );
}

type Action = { label: string; run: () => Promise<void>; quiet?: boolean };

function Row({
  heading,
  lines,
  actions,
  onOpen,
}: {
  heading: string;
  lines: string[];
  actions: Action[];
  onOpen?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);

  async function run(action: Action) {
    setBusy(true);
    setFailed(null);
    try {
      await action.run();
    } catch (caught) {
      console.error('[admin] action failed', caught);
      const code =
        caught && typeof caught === 'object' && 'code' in caught
          ? String((caught as { code?: unknown }).code)
          : '';
      setFailed(
        code.includes('permission-denied')
          ? 'Refused by the rules — your uid isn’t in isAdmin().'
          : `That didn’t work. ${code || 'Try again.'}`,
      );
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={styles.row}>
      <Pressable style={styles.rowBody} onPress={onOpen} disabled={!onOpen}>
        <RNText style={styles.rowHeading}>{heading}</RNText>
        {lines.filter(Boolean).map((line) => (
          <RNText key={line} style={styles.rowLine}>
            {line}
          </RNText>
        ))}
        {failed ? <RNText style={styles.problem}>{failed}</RNText> : null}
      </Pressable>

      <View style={styles.actions}>
        {actions.map((action) => (
          <Pressable
            key={action.label}
            accessibilityRole="button"
            disabled={busy}
            onPress={() => run(action)}
            style={({ pressed }) => [
              styles.action,
              action.quiet && styles.actionQuiet,
              pressed && styles.pressed,
            ]}>
            <RNText style={[styles.actionLabel, action.quiet && styles.actionLabelQuiet]}>
              {busy ? '…' : action.label}
            </RNText>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: Art.background },
  content: {
    width: '100%',
    maxWidth: ArtMaxWidth,
    alignSelf: 'center',
    padding: ArtSpacing.xl,
    gap: ArtSpacing.md,
  },
  back: { fontFamily: Fonts.body, fontSize: 14, color: Art.inkMuted },
  title: { fontFamily: Fonts.displayBold, fontSize: 34, color: Art.ink },
  body: { fontFamily: Fonts.body, fontSize: 15, lineHeight: 23, color: Art.inkMuted, maxWidth: 560 },
  muted: { fontFamily: Fonts.body, fontSize: 14, color: Art.inkMuted },
  problem: { fontFamily: Fonts.body, fontSize: 13, lineHeight: 20, color: Art.live },
  section: { marginTop: ArtSpacing.xl, gap: ArtSpacing.md },
  sectionTitle: { fontFamily: Fonts.bodySemiBold, fontSize: 17, color: Art.ink },
  rows: { gap: ArtSpacing.md },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: ArtSpacing.lg,
    padding: ArtSpacing.lg,
    borderRadius: ArtRadii.md,
    borderWidth: 1,
    borderColor: Art.line,
    backgroundColor: Art.surface,
    flexWrap: 'wrap',
  },
  rowBody: { flexGrow: 1, flexBasis: 240, gap: 2 },
  rowHeading: { fontFamily: Fonts.bodySemiBold, fontSize: 15, color: Art.ink },
  rowLine: { fontFamily: Fonts.body, fontSize: 13, color: Art.inkMuted },
  actions: { flexDirection: 'row', gap: ArtSpacing.sm },
  action: {
    paddingVertical: 10,
    paddingHorizontal: ArtSpacing.lg,
    borderRadius: ArtRadii.sm,
    backgroundColor: Art.ink,
  },
  actionQuiet: {
    backgroundColor: Art.surface,
    borderWidth: 1,
    borderColor: Art.lineStrong,
  },
  pressed: { opacity: 0.85 },
  actionLabel: { fontFamily: Fonts.bodySemiBold, fontSize: 14, color: Art.onInk },
  actionLabelQuiet: { color: Art.ink },
});
