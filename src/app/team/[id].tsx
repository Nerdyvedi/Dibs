import { Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { ActivityIndicator, Linking, Pressable, StyleSheet, TextInput, View } from 'react-native';

import { requestTitle, requestWhen, StatusBadge } from '@/components/concierge-status';
import { PageNav } from '@/components/page-nav';
import { TeamGate } from '@/components/team-gate';
import { Card } from '@/components/ui/card';
import { Pill } from '@/components/ui/pill';
import { Screen } from '@/components/ui/screen';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, MaxFormWidth, Radii, Spacing } from '@/constants/theme';
import { useConciergeRequest, useTeamNotes, useTeamRoster } from '@/hooks/use-concierge';
import {
  addTeamNote,
  assignConciergeRequest,
  setConciergeStatus,
  type ConciergeRequest,
} from '@/lib/concierge';
import { CONCIERGE_STATUSES, LIMITS, STATUS_LABELS } from '@/lib/concierge-model';
import { useAuth } from '@/state/auth';

/** One request, for the team: the ask, who owns it, where it stands, notes. */
export default function TeamRequestScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();

  return (
    <Screen scroll maxWidth={MaxFormWidth} contentStyle={styles.screen}>
      <Stack.Screen options={{ title: 'Request' }} />
      <PageNav fallback="/team" />
      <TeamGate>{() => <RequestDetail id={id} />}</TeamGate>
    </Screen>
  );
}

function RequestDetail({ id }: { id: string }) {
  const { data: request, loading, error } = useConciergeRequest(id);

  if (loading) return <ActivityIndicator color={Colors.ink} style={styles.loading} />;
  if (error || !request) {
    return (
      <Text variant="body" color={Colors.eyebrow}>
        {error ?? 'This request doesn’t exist.'}
      </Text>
    );
  }

  return (
    <View style={styles.detail}>
      <StatusBadge status={request.status} />
      <Text variant="display">{requestTitle(request)}</Text>

      <Card style={styles.card}>
        <Field label="When" value={requestWhen(request)} />
        <Field label="Near" value={request.nearLabel || 'Not given'} />
        {request.nearLat != null && request.nearLng != null && (
          <Field label="Pin" value={`${request.nearLat.toFixed(4)}, ${request.nearLng.toFixed(4)}`} />
        )}
        <Field label="Anything else" value={request.notes || 'Nothing'} />
        <View style={styles.field}>
          <Text variant="eyebrow" color={Colors.inkFaint}>
            Organizer
          </Text>
          <Text variant="body">{request.organizerName}</Text>
          {request.organizerEmail ? (
            <Pressable
              accessibilityRole="link"
              onPress={() => Linking.openURL(`mailto:${request.organizerEmail}`)}>
              <Text variant="bodyStrong" color={Colors.eyebrow}>
                {request.organizerEmail}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </Card>

      <StatusPicker request={request} />
      <AssigneePicker request={request} />
      <Notes requestId={request.id} />
    </View>
  );
}

function StatusPicker({ request }: { request: ConciergeRequest }) {
  const [error, setError] = useState<string | null>(null);

  async function choose(status: ConciergeRequest['status']) {
    if (status === request.status) return;
    setError(null);
    try {
      await setConciergeStatus(request.id, status);
    } catch {
      setError('Couldn’t change the status. Try again.');
    }
  }

  return (
    <Section title="Status">
      <View style={styles.pills}>
        {CONCIERGE_STATUSES.map((status) => (
          <Pill
            key={status}
            label={STATUS_LABELS[status]}
            selected={request.status === status}
            onPress={() => void choose(status)}
          />
        ))}
      </View>
      {error && (
        <Text variant="label" color={Colors.eyebrow}>
          {error}
        </Text>
      )}
    </Section>
  );
}

function AssigneePicker({ request }: { request: ConciergeRequest }) {
  const { data: roster, loading } = useTeamRoster(true);
  const [error, setError] = useState<string | null>(null);

  async function choose(uid: string | null) {
    setError(null);
    try {
      await assignConciergeRequest(request.id, roster.find((member) => member.uid === uid) ?? null);
    } catch {
      setError('Couldn’t change who owns this. Try again.');
    }
  }

  return (
    <Section title="Owner">
      {loading ? (
        <ActivityIndicator color={Colors.ink} />
      ) : (
        <View style={styles.pills}>
          <Pill label="Unassigned" selected={!request.assigneeId} onPress={() => void choose(null)} />
          {roster.map((member) => (
            <Pill
              key={member.uid}
              label={member.name}
              selected={request.assigneeId === member.uid}
              onPress={() => void choose(member.uid)}
            />
          ))}
        </View>
      )}
      {!loading && roster.length === 0 && (
        <Text variant="caption">
          The roster is empty. Run the Team access workflow with “sync” to fill it.
        </Text>
      )}
      {request.assigneeId && !roster.some((member) => member.uid === request.assigneeId) && (
        <Text variant="caption">Owned by {request.assigneeName}, who is no longer on the team.</Text>
      )}
      {error && (
        <Text variant="label" color={Colors.eyebrow}>
          {error}
        </Text>
      )}
    </Section>
  );
}

/** Internal notes. Append-only, and never shown to the organizer. */
function Notes({ requestId }: { requestId: string }) {
  const { user } = useAuth();
  const { data: notes, loading } = useTeamNotes(requestId, true);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function save() {
    const text = draft.trim();
    if (!user || !text || saving) return;
    setSaving(true);
    setError(null);
    try {
      await addTeamNote(requestId, user, text);
      setDraft('');
    } catch {
      setError('Couldn’t save the note. Try again.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Section title="Internal notes · team only">
      {loading ? (
        <ActivityIndicator color={Colors.ink} />
      ) : notes.length === 0 ? (
        <Text variant="caption">No notes yet.</Text>
      ) : (
        notes.map((note) => (
          <View key={note.id} style={styles.note}>
            <Text variant="label">
              {note.authorName}
              <Text variant="caption">
                {note.createdAt
                  ? ` · ${note.createdAt.toLocaleString('en-US', { dateStyle: 'medium', timeStyle: 'short' })}`
                  : ' · saving…'}
              </Text>
            </Text>
            <Text variant="body">{note.text}</Text>
          </View>
        ))
      )}

      <TextInput
        value={draft}
        onChangeText={setDraft}
        placeholder="Add a note for the team…"
        placeholderTextColor={Colors.inkFaint}
        multiline
        maxLength={LIMITS.note}
        accessibilityLabel="New internal note"
        style={styles.noteInput}
      />
      <Pressable
        accessibilityRole="button"
        disabled={!draft.trim() || saving}
        onPress={save}
        style={({ pressed }) => [styles.saveNote, (!draft.trim() || saving || pressed) && styles.dim]}>
        <Text variant="label" color={Colors.onInk}>
          {saving ? 'Saving…' : 'Add note'}
        </Text>
      </Pressable>
      {error && (
        <Text variant="label" color={Colors.eyebrow}>
          {error}
        </Text>
      )}
    </Section>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {title}
      </Text>
      {children}
    </View>
  );
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.field}>
      <Text variant="eyebrow" color={Colors.inkFaint}>
        {label}
      </Text>
      <Text variant="body">{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    gap: Spacing.md,
  },
  loading: {
    marginTop: Spacing.xxl,
  },
  detail: {
    gap: Spacing.lg,
  },
  card: {
    gap: Spacing.md,
  },
  field: {
    gap: 2,
  },
  section: {
    gap: Spacing.sm,
  },
  pills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  note: {
    gap: 2,
    padding: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.surfaceSunken,
  },
  noteInput: {
    minHeight: 80,
    padding: Spacing.md,
    borderRadius: Radii.md,
    borderWidth: Border.width,
    borderColor: Border.color,
    backgroundColor: Colors.surface,
    fontFamily: Fonts.body,
    fontSize: 15,
    color: Colors.ink,
    textAlignVertical: 'top',
  },
  saveNote: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  dim: {
    opacity: 0.6,
  },
});
