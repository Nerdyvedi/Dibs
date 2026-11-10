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
