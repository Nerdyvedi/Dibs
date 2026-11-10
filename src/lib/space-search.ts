import type { EventKind, Space, SpaceCategory } from '@/types';

/**
 * The homepage's "Popular" chips, and which of the planning flow's four event
 * kinds each one starts.
 *
 * The chips are the words people use; the kinds are what the flow, requests
 * and events are built on. Mapping one onto the other gets friendlier words
 * on the front door without forking the data model behind it.
 */
export const POPULAR_CHIPS: readonly { label: string; kind: EventKind }[] = [
  { label: 'Birthday', kind: 'party' },
  { label: 'Dinner', kind: 'party' },
  { label: 'Workshop', kind: 'workshop' },
  { label: 'Book club', kind: 'meeting' },
  { label: 'Team event', kind: 'meeting' },
];

function normalise(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase();
}

/**
 * Whether a space matches what someone typed into the homepage search.
 *
 * Every word has to appear somewhere — name, neighbourhood, description, the
 * "great for" tags or any of its kinds of place — so "gallery fishtown"
 * narrows rather than widens. Accents are ignored so "cafe" finds "Café".
 *
 * Category labels are passed in rather than imported, so this stays a plain
 * function the test runner can load without the app's module aliases.
 */
export function matchesSearch(
  space: Space,
  query: string,
  categoryLabels: Record<SpaceCategory, string>,
): boolean {
  const words = normalise(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return true;

  const haystack = normalise(
    [
      space.name,
      space.neighbourhood,
      space.description,
      ...space.greatFor,
      ...space.categories.map((category) => categoryLabels[category]),
    ].join(' '),
  );

  return words.every((word) => haystack.includes(word));
}

/** Words that point at one of the four event kinds, checked in this order. */
const KIND_WORDS: readonly [EventKind, RegExp][] = [
  ['workshop', /\b(workshop|class|craft|zine|lesson)s?\b/],
  ['meeting', /\b(book ?club|team|meeting|meetup|offsite|reading group|study)s?\b/],
  ['party', /\b(birthday|dinner|party|parties|celebration|celebrate|anniversary|shower|drinks)s?\b/],
];

/**
 * What the homepage's "What are you planning?" box can tell the planning flow
 * before it asks anything: the kind of event, and how many people.
 *
 * Deliberately conservative. A guess the person has to undo is worse than a
 * question they have to answer, so anything unclear is left for the flow.
 */
export function readPlanText(text: string): { kind?: EventKind; headcount?: number } {
  const lower = normalise(text);
  const kind = KIND_WORDS.find(([, pattern]) => pattern.test(lower))?.[0];

  // "for 15", "15 people", "15 guests", "group of 15".
  const match =
    lower.match(/\bfor (\d{1,4})\b/) ??
    lower.match(/\b(\d{1,4}) ?(people|guests|friends|of us|ppl)\b/) ??
    lower.match(/\bgroup of (\d{1,4})\b/);
  const count = match ? Number.parseInt(match[1], 10) : Number.NaN;
  const headcount = count >= 2 && count <= 1000 ? count : undefined;

  return { ...(kind ? { kind } : {}), ...(headcount ? { headcount } : {}) };
}
