import type { Availability, TimeSlot, Weekday } from '@/types';

export const WEEKDAYS: Weekday[] = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];

export const WEEKDAY_LABELS: Record<Weekday, string> = {
  mon: 'Mon',
  tue: 'Tue',
  wed: 'Wed',
  thu: 'Thu',
  fri: 'Fri',
  sat: 'Sat',
  sun: 'Sun',
};

export const TIME_SLOTS: TimeSlot[] = ['morning', 'afternoon', 'evening'];

export const TIME_SLOT_LABELS: Record<TimeSlot, string> = {
  morning: 'Mornings',
  afternoon: 'Afternoons',
  evening: 'Evenings',
};

/** Short forms used in the badge on a space card. */
const SLOT_SHORT: Record<TimeSlot, string> = {
  morning: 'mornings',
  afternoon: 'afternoons',
  evening: 'eves',
};

export const EMPTY_AVAILABILITY: Availability = { days: [], slots: [] };

/** Sorts days into calendar order, since the host may tick them in any order. */
function inWeekOrder(days: Weekday[]): Weekday[] {
  return WEEKDAYS.filter((day) => days.includes(day));
}

/**
 * Collapses days into ranges: [fri, sat, sun] reads "Fri–Sun" rather than
 * "Fri, Sat, Sun". Only runs of three or more collapse — "Sat, Sun" is
 * clearer than "Sat–Sun".
 */
function formatDays(days: Weekday[]): string {
  const ordered = inWeekOrder(days);
  if (ordered.length === 0) return '';
  if (ordered.length === WEEKDAYS.length) return 'Any day';

  const runs: Weekday[][] = [];
  for (const day of ordered) {
    const currentRun = runs[runs.length - 1];
    const previousIndex = currentRun ? WEEKDAYS.indexOf(currentRun[currentRun.length - 1]) : -2;

    if (WEEKDAYS.indexOf(day) === previousIndex + 1) {
      currentRun.push(day);
    } else {
      runs.push([day]);
    }
  }

  return runs
    .map((run) =>
      run.length >= 3
        ? `${WEEKDAY_LABELS[run[0]]}–${WEEKDAY_LABELS[run[run.length - 1]]}`
        : run.map((day) => WEEKDAY_LABELS[day]).join(', '),
    )
    .join(', ');
}

/** Human-readable summary, e.g. "Fri–Sun eves". */
export function formatAvailability(availability: Availability): string {
  const days = formatDays(availability.days);
  const slots = availability.slots.map((slot) => SLOT_SHORT[slot]).join(' & ');

  if (!days && !slots) return 'Ask the host';
  if (!slots) return days;
  if (!days) return slots.charAt(0).toUpperCase() + slots.slice(1);
  return `${days} ${slots}`;
}

/** True when the space is open on every day and slot the organizer asked for. */
export function matchesAvailability(
  availability: Availability,
  wantedDays: Weekday[],
  wantedSlots: TimeSlot[],
): boolean {
  const dayOk = wantedDays.length === 0 || wantedDays.some((day) => availability.days.includes(day));
  const slotOk =
    wantedSlots.length === 0 || wantedSlots.some((slot) => availability.slots.includes(slot));
  return dayOk && slotOk;
}

/**
 * Reads listings written before availability was structured, where it was a
 * free-text string like "Fri–Sun eves". Best-effort: it keeps old seed data
 * and any hand-entered listings displayable instead of blank.
 */
export function parseLegacyAvailability(text: string): Availability {
  const lower = text.toLowerCase();

  const days = WEEKDAYS.filter((day) => lower.includes(day));
  const slots = TIME_SLOTS.filter((slot) => {
    if (slot === 'evening') return lower.includes('eve') || lower.includes('night');
    if (slot === 'morning') return lower.includes('morning');
    return lower.includes('afternoon') || lower.includes('day');
  });

  if (lower.includes('weekend')) days.push('sat', 'sun');
  if (lower.includes('wkday') || lower.includes('weekday')) days.push('mon', 'tue', 'wed', 'thu');

  return { days: inWeekOrder([...new Set(days)]), slots };
}
