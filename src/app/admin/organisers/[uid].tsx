import { useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { EnquiryTable, EventTable } from '@/components/admin/tables';
import {
  adminStyles,
  Button,
  Card,
  LinkText,
  LoadState,
  Notice,
  Page,
  Section,
  useAdminData,
} from '@/components/admin/ui';
import { Text } from '@/components/ui/text';
import { Colors, Spacing } from '@/constants/theme';
import { admin, formatDate, ROLE_LABELS, type AccountRow } from '@/lib/admin';

export default function Organiser() {
  const { uid } = useLocalSearchParams<{ uid: string }>();
  const loaded = useAdminData(() => admin.organiser(String(uid)), [uid]);

  return (
    <LoadState loaded={loaded}>
      {(data) => (
        <Page
          title={data.account.name || data.account.email || data.account.uid}
          subtitle={`${ROLE_LABELS[data.account.role]} · ${data.account.email}`}
          back={{ href: '/admin/organisers', label: 'Organisers' }}
          actions={<Suspend account={data.account} reload={loaded.reload} />}>
          {data.account.suspended ? (
            <Notice>
              Suspended: this account can’t sign in. Its events and listings stay as they were.
            </Notice>
          ) : null}
          <Section title="Profile">
            <Card>
              <Row label="Email" value={data.account.email || '—'} />
              <Row label="Registered" value={formatDate(data.account.createdAt, true)} />
              <Row label="Last signed in" value={formatDate(data.account.lastSignInAt, true)} />
              <Row label="City" value={data.account.city || '—'} />
              <Row label="Instagram" value={data.account.instagram || '—'} />
              <Row label="About" value={data.account.bio || '—'} />
              <View style={styles.row}>
                <Text variant="label" color={Colors.inkMuted} style={styles.label}>
                  Venues owned
                </Text>
                <View style={adminStyles.row}>
                  {data.account.venues.length === 0 ? (
                    <Text variant="body">—</Text>
                  ) : (
                    data.account.venues.map((venueId) => (
                      <LinkText key={venueId} href={`/admin/venues/${venueId}`}>
                        {venueId}
                      </LinkText>
                    ))
                  )}
                </View>
              </View>
              <Text variant="caption">Account id {data.account.uid}</Text>
            </Card>
          </Section>
          <Section title={`Events created (${data.events.length})`}>
            <EventTable rows={data.events} />
          </Section>
          <Section title={`Venues contacted and enquiries (${data.enquiries.length})`}>
            <EnquiryTable rows={data.enquiries} showVenue />
          </Section>
        </Page>
      )}
    </LoadState>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text variant="label" color={Colors.inkMuted} style={styles.label}>
        {label}
      </Text>
      <Text variant="body" style={styles.value}>
        {value}
      </Text>
    </View>
  );
}

/** The server refuses to suspend an admin; the button is not offered either. */
function Suspend({ account, reload }: { account: AccountRow; reload: () => void }) {
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  if (account.role === 'admin') return null;

  async function run() {
    setBusy(true);
    setError(null);
    try {
      await admin.setAccountSuspended(account.uid, !account.suspended);
      setConfirming(false);
      reload();
    } catch (runError) {
      setError(runError instanceof Error ? runError.message : 'That didn’t work.');
    } finally {
      setBusy(false);
    }
  }

  if (account.suspended) {
    return (
      <View style={styles.actions}>
        <Button label={busy ? 'Saving…' : 'Reactivate account'} onPress={() => void run()} disabled={busy} />
        {error ? <Notice tone="error">{error}</Notice> : null}
      </View>
    );
  }
  return (
    <View style={styles.actions}>
      {confirming ? (
        <View style={adminStyles.row}>
          <Text variant="body">Suspend and sign them out everywhere?</Text>
          <Button variant="danger" label={busy ? 'Suspending…' : 'Suspend'} onPress={() => void run()} disabled={busy} />
          <Button variant="secondary" label="Cancel" onPress={() => setConfirming(false)} />
        </View>
      ) : (
        <Button variant="secondary" label="Suspend account" onPress={() => setConfirming(true)} />
      )}
      {error ? <Notice tone="error">{error}</Notice> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.md },
  label: { width: 140 },
  value: { flex: 1, minWidth: 200 },
  actions: { gap: Spacing.sm, alignItems: 'flex-end' },
});
