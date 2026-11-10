import { useRouter } from 'expo-router';
import { useState, type ReactNode } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text as RNText,
  TextInput,
  View,
} from 'react-native';

import { AddressAutocomplete } from '@/components/address-autocomplete';
import { DatePicker, toISODate } from '@/components/ui/date-picker';
import { Pill } from '@/components/ui/pill';
import { Stepper } from '@/components/ui/stepper';
import { Text } from '@/components/ui/text';
import { Border, Colors, Fonts, Radii, Spacing, hardShadow } from '@/constants/theme';
import { submitConciergeRequest } from '@/lib/concierge';
import { draftProblems, type ConciergeDraft, type DraftProblem } from '@/lib/concierge-model';
import { formatTime, START_TIMES } from '@/lib/time';
import { useAuth } from '@/state/auth';
import type { EventKind, LatLng } from '@/types';

/** The occasions on offer, in the words people use, and the kind each one is. */
const OCCASIONS: { label: string; glyph: string; kind: EventKind }[] = [
  { label: 'Birthday', glyph: '🎂', kind: 'party' },
  { label: 'Dinner', glyph: '🍽️', kind: 'party' },
  { label: 'Celebration', glyph: '🥂', kind: 'party' },
  { label: 'Workshop', glyph: '🎨', kind: 'workshop' },
  { label: 'Book club', glyph: '📖', kind: 'meeting' },
  { label: 'Team event', glyph: '🗓️', kind: 'meeting' },
  { label: 'Something else', glyph: '✨', kind: 'other' },
];

const MIN_PEOPLE = 2;
const MAX_PEOPLE = 400;

type Field = 'occasion' | 'near' | 'people' | 'date' | 'time';

/** What to say, and which blank to open, when a required answer is missing. */
const PROBLEMS: Record<DraftProblem, { field: Field; message: string }> = {
  occasion: { field: 'occasion', message: 'Pick what you’re planning.' },
  people: { field: 'people', message: 'Tell us roughly how many people.' },
  date: { field: 'date', message: 'Pick a date from today on.' },
};

/**
 * The hero's fill-in-the-blanks planner: "I'm planning a [Birthday] near
 * [2040 Market St.] for [30 people]. It's happening on [Sat, Nov 21] at
 * [7:00 PM]."
 *
 * This is concierge intake. "Plan with Dibs" saves the answers as a request
 * for the Dibs team (signing the person in first if needed) and opens its
 * status page. What, how many and when are required, because the team can't
 * start without them; where and what time are optional. A missing answer
 * opens its own blank rather than showing a form error.
 */
export function PlannerCard({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const { user, signInWithGoogle } = useAuth();

  const [occasion, setOccasion] = useState<(typeof OCCASIONS)[number] | null>(null);
  const [near, setNear] = useState('');
  const [pin, setPin] = useState<LatLng | null>(null);
  const [people, setPeople] = useState<number | null>(null);
  const [date, setDate] = useState<Date | null>(null);
  const [time, setTime] = useState<number | null>(null);
  const [notes, setNotes] = useState('');
  const [open, setOpen] = useState<Field | null>(null);
  const [hint, setHint] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  function draft(): ConciergeDraft {
    return {
      kind: occasion?.kind ?? null,
      occasion: occasion?.label ?? '',
      nearLabel: near,
      ...(pin ? { nearLat: pin.lat, nearLng: pin.lng } : {}),
      headcount: people,
      dateISO: date ? toISODate(date) : null,
      startMinutes: time,
      notes,
    };
  }

  async function submit() {
    if (sending) return;
    const request = draft();
    const [first] = draftProblems(request);
    if (first) {
      setHint(PROBLEMS[first].message);
      if (first === 'people') setPeople((current) => current ?? 20);
      setOpen(PROBLEMS[first].field);
      return;
    }

    setError(null);
    setSending(true);
    try {
      const account = user ?? (await signInWithGoogle());
      const id = await submitConciergeRequest(request, account);
      router.push(`/concierge/${id}`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Couldn’t send your request. Try again.');
    } finally {
      setSending(false);
    }
  }

  function close() {
    setOpen(null);
    setHint(null);
  }

  const dateLabel = date?.toLocaleDateString('en-US', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });

  return (
    <View style={[styles.card, compact && styles.cardCompact]}>
      <View style={styles.line}>
        <Words>I’m planning a</Words>
        <Blank
          glyph={occasion?.glyph ?? '🗓️'}
          value={occasion?.label}
          placeholder="occasion"
          onPress={() => setOpen('occasion')}
        />
        <Words>near</Words>
        <Blank glyph="📍" value={near || undefined} placeholder="an address" onPress={() => setOpen('near')} />
      </View>
      <View style={styles.line}>
        <Words>for</Words>
        <Blank
          glyph="👥"
          value={people ? `${people} people` : undefined}
          placeholder="how many"
          onPress={() => {
            // The stepper needs a number to start from; 20 is the plan
            // flow's default too.
            setPeople((current) => current ?? 20);
            setOpen('people');
          }}
        />
        <Words>.</Words>
      </View>
      <View style={styles.line}>
        <Words>It’s happening on</Words>
        <Blank glyph="📅" value={dateLabel} placeholder="a date" onPress={() => setOpen('date')} />
        <Words>at</Words>
        <Blank
          glyph="🕖"
          value={time != null ? formatTime(time) : undefined}
          placeholder="a time"
          onPress={() => setOpen('time')}
        />
        <Words>.</Words>
      </View>

      <View style={styles.notes}>
        <RNText style={styles.sparkle}>✦</RNText>
        <TextInput
          value={notes}
          onChangeText={setNotes}
          placeholder="Anything else? (e.g., budget, food, vibe, special requests…)"
          placeholderTextColor={Colors.inkFaint}
          accessibilityLabel="Anything else"
          style={styles.notesInput}
        />
      </View>

      {error && (
        <Text variant="label" color={Colors.eyebrow}>
          {error}
        </Text>
      )}

      <Pressable
        accessibilityRole="button"
        accessibilityState={{ busy: sending }}
        disabled={sending}
        onPress={submit}
        style={({ pressed }) => [styles.submit, (pressed || sending) && styles.pressed]}>
        <Text variant="heading" color={Colors.onInk}>
          {sending ? 'Sending…' : 'Plan with Dibs →'}
        </Text>
      </Pressable>

      <Sheet title="What are you planning?" open={open === 'occasion'} onClose={close} hint={hint}>
        <View style={styles.options}>
          {OCCASIONS.map((option) => (
            <Pill
              key={option.label}
              label={`${option.glyph} ${option.label}`}
              selected={occasion?.label === option.label}
              onPress={() => {
                setOccasion(option);
                close();
              }}
            />
          ))}
        </View>
      </Sheet>

      <Sheet title="Near where?" open={open === 'near'} onClose={close} hint={hint} done>
        <AddressAutocomplete
          value={near}
          onChangeText={(text) => {
            setNear(text);
            setPin(null);
          }}
          onResolved={(resolved) => {
            if (resolved.pin) setPin(resolved.pin);
          }}
        />
        <Text variant="caption">An address, a corner or a campus building — anything to measure from.</Text>
      </Sheet>

      <Sheet title="How many people?" open={open === 'people'} onClose={close} hint={hint} done>
        <Stepper
          value={people ?? 20}
          onChange={(next) => setPeople(next)}
          min={MIN_PEOPLE}
          max={MAX_PEOPLE}
          step={1}
        />
      </Sheet>

      <Sheet title="Which day?" open={open === 'date'} onClose={close} hint={hint}>
        <DatePicker
          value={date}
          onChange={(picked) => {
            setDate(picked);
            close();
          }}
        />
      </Sheet>

      <Sheet title="What time does it start?" open={open === 'time'} onClose={close} hint={hint}>
        <ScrollView style={styles.timeList} contentContainerStyle={styles.options}>
          {START_TIMES.map((minutes) => (
            <Pill
              key={minutes}
              label={formatTime(minutes)}
              selected={time === minutes}
              onPress={() => {
                setTime(minutes);
                close();
              }}
            />
          ))}
        </ScrollView>
      </Sheet>
    </View>
  );
}

function Words({ children }: { children: ReactNode }) {
  return <Text style={styles.words}>{children}</Text>;
}

/** One fill-in blank: a soft pill showing the answer, or a muted prompt. */
function Blank({
  glyph,
  value,
  placeholder,
  onPress,
}: {
  glyph: string;
  value?: string;
  placeholder: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${value}, change` : `Choose ${placeholder}`}
      onPress={onPress}
      style={({ pressed }) => [styles.blank, pressed && styles.pressed]}>
      <RNText style={styles.blankGlyph}>{glyph}</RNText>
      <Text variant="bodyStrong" color={value ? Colors.ink : Colors.inkFaint} numberOfLines={1}>
        {value ?? placeholder}
      </Text>
    </Pressable>
  );
}

/** A small centred dialog holding one blank's picker. */
function Sheet({
  title,
  open,
  onClose,
  hint,
  done = false,
  children,
}: {
  title: string;
  open: boolean;
  onClose: () => void;
  /** Why this blank was opened for them, when it was. */
  hint?: string | null;
  /** Show a Done button, for pickers that do not close on their own. */
  done?: boolean;
  children: ReactNode;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Close">
        <Pressable style={styles.sheet} onPress={() => {}}>
          <Text variant="title">{title}</Text>
          {hint ? (
            <Text variant="label" color={Colors.eyebrow}>
              {hint}
            </Text>
          ) : null}
          {children}
          {done && (
            <Pressable
              accessibilityRole="button"
              onPress={onClose}
              style={({ pressed }) => [styles.done, pressed && styles.pressed]}>
              <Text variant="heading" color={Colors.onInk}>
                Done
              </Text>
            </Pressable>
          )}
        </Pressable>
      </Pressable>
    </Modal>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: Spacing.md,
    padding: Spacing.xl,
    maxWidth: 560,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    borderWidth: Border.width,
    borderColor: Border.color,
    ...hardShadow(8),
  },
  cardCompact: {
    padding: Spacing.lg,
  },
  line: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  words: {
    fontFamily: Fonts.bodyMedium,
    fontSize: 17,
    lineHeight: 24,
    color: Colors.ink,
  },
  blank: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 260,
    paddingHorizontal: Spacing.md,
    paddingVertical: 7,
    borderRadius: Radii.pill,
    backgroundColor: Colors.brandSoft,
  },
  blankGlyph: {
    fontSize: 14,
  },
  notes: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginTop: Spacing.xs,
    paddingHorizontal: Spacing.md,
    borderRadius: Radii.md,
    backgroundColor: Colors.background,
  },
  sparkle: {
    fontSize: 16,
    color: Colors.accent,
  },
  notesInput: {
    flex: 1,
    minWidth: 0,
    paddingVertical: Spacing.md,
    fontFamily: Fonts.body,
    fontSize: 14,
    color: Colors.ink,
    outlineStyle: 'none',
  } as object,
  submit: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.md,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
  pressed: {
    opacity: 0.85,
  },
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: Spacing.lg,
    backgroundColor: 'rgba(36, 36, 32, 0.45)',
  },
  sheet: {
    width: '100%',
    maxWidth: 440,
    gap: Spacing.lg,
    padding: Spacing.xl,
    borderRadius: Radii.xl,
    backgroundColor: Colors.surface,
    ...hardShadow(10),
  },
  options: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  timeList: {
    maxHeight: 280,
  },
  done: {
    alignSelf: 'flex-end',
    paddingHorizontal: Spacing.xl,
    paddingVertical: Spacing.sm,
    borderRadius: Radii.pill,
    backgroundColor: Colors.accent,
  },
});
