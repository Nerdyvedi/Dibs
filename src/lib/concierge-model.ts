import type { EventKind } from '@/types';

/**
 * Concierge requests: what an organizer asks the Dibs team to plan.
 *
 * Kept free of Firebase so the shape and its checks can be tested on their
 * own, and so firestore.rules has one plain description to mirror. Any limit
 * changed here must change in the rules too (search "concierge_requests").
 */

export const CONCIERGE_STATUSES = [
  'submitted',
  'planning',
  'awaiting_decision',
  'booked',
  'closed',
] as const;

export type ConciergeStatus = (typeof CONCIERGE_STATUSES)[number];

/** Labels for the organizer: what is happening, in their words. */
export const STATUS_LABELS: Record<ConciergeStatus, string> = {
  submitted: 'Submitted',
  planning: 'Being planned',
  awaiting_decision: 'Awaiting your decision',
  booked: 'Booked',
  closed: 'Closed',
};

/** One line under the label, saying what happens next. */
export const STATUS_BLURBS: Record<ConciergeStatus, string> = {
  submitted: 'We have your request. Someone from the Dibs team will pick it up shortly.',
  planning: 'The Dibs team is finding spaces and checking availability for you.',
  awaiting_decision: 'Options are ready. Have a look and tell us which one you want.',
  booked: 'Your space is booked. Time to bring your people together.',
  closed: 'This request is closed.',
};

/** The organizer-facing journey, in order. `closed` sits outside it. */
export const STATUS_STEPS: ConciergeStatus[] = ['submitted', 'planning', 'awaiting_decision', 'booked'];

export const LIMITS = {
  occasion: 60,
  near: 200,
  notes: 2000,
  minHeadcount: 2,
  maxHeadcount: 400,
  note: 4000,
} as const;

const KINDS: readonly EventKind[] = ['party', 'meeting', 'workshop', 'other'];

/** What the planner card collects. */
export type ConciergeDraft = {
  kind: EventKind | null;
  /** As the organizer picked it, e.g. "Birthday". */
  occasion: string;
  nearLabel: string;
  nearLat?: number;
  nearLng?: number;
  headcount: number | null;
  /** YYYY-MM-DD. */
  dateISO: string | null;
  /** Minutes after midnight. */
  startMinutes: number | null;
  notes: string;
};

/** The fields a request needs before the team can do anything with it. */
export type DraftProblem = 'occasion' | 'people' | 'date';

function isISODate(value: string): boolean {
  const match = value.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return date.getMonth() === Number(match[2]) - 1 && date.getDate() === Number(match[3]);
}

/** Today as YYYY-MM-DD in local time. */
export function todayISO(now: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

/**
 * What is missing or wrong, in the order the card asks for it. Empty means
 * the draft can be submitted.
 *
 * Where and what time are optional: plenty of people know the day and the
 * size of their party before they know the neighbourhood.
 */
export function draftProblems(draft: ConciergeDraft, now: Date = new Date()): DraftProblem[] {
  const problems: DraftProblem[] = [];

  if (!draft.kind || !KINDS.includes(draft.kind) || !draft.occasion.trim() || draft.occasion.length > LIMITS.occasion) {
    problems.push('occasion');
  }
  if (
    draft.headcount == null ||
    !Number.isInteger(draft.headcount) ||
    draft.headcount < LIMITS.minHeadcount ||
    draft.headcount > LIMITS.maxHeadcount
  ) {
    problems.push('people');
  }
  if (!draft.dateISO || !isISODate(draft.dateISO) || draft.dateISO < todayISO(now)) {
    problems.push('date');
  }
  return problems;
}

/**
 * The document written to Firestore for a valid draft, minus the fields the
 * data layer adds (organizer, timestamps). Optional fields are left out
 * rather than written empty, matching the rules' allowed keys.
 */
export function draftToFields(draft: ConciergeDraft) {
  const near = draft.nearLabel.trim().slice(0, LIMITS.near);
  const notes = draft.notes.trim().slice(0, LIMITS.notes);
  const hasPin = Number.isFinite(draft.nearLat) && Number.isFinite(draft.nearLng);
  return {
    kind: draft.kind as EventKind,
    occasion: draft.occasion.trim(),
    headcount: draft.headcount as number,
    dateISO: draft.dateISO as string,
    ...(near ? { nearLabel: near } : {}),
    ...(near && hasPin ? { nearLat: draft.nearLat as number, nearLng: draft.nearLng as number } : {}),
    ...(draft.startMinutes != null ? { startMinutes: draft.startMinutes } : {}),
    ...(notes ? { notes } : {}),
  };
}
