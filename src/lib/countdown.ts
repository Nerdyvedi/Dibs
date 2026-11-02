/**
 * How long is left, in the units that matter at that distance.
 *
 * An auction is the one screen where the clock is part of the product:
 * "2 days" is all anyone needs a week out, and in the last minute the
 * seconds are the whole story. Showing seconds on a three-day lot is
 * noise; hiding them in the final minute is withholding the only thing
 * being asked.
 */

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

export function formatRemaining(endsAt: Date, now: Date = new Date()): string {
  const left = endsAt.getTime() - now.getTime();
  if (left <= 0) return 'Ended';

  if (left >= DAY) {
    const days = Math.floor(left / DAY);
    const hours = Math.floor((left % DAY) / HOUR);
    return hours === 0 ? `${days}d left` : `${days}d ${hours}h left`;
  }

  if (left >= HOUR) {
    const hours = Math.floor(left / HOUR);
    const minutes = Math.floor((left % HOUR) / MINUTE);
    return minutes === 0 ? `${hours}h left` : `${hours}h ${minutes}m left`;
  }

  const minutes = Math.floor(left / MINUTE);
  const seconds = Math.floor((left % MINUTE) / 1000);
  return minutes === 0 ? `${seconds}s left` : `${minutes}m ${seconds}s left`;
}

/**
 * Whether to re-render every second rather than every minute.
 *
 * Ticking a three-day countdown once a second wakes the whole list
 * sixty times a minute to redraw a number that has not changed.
 */
export function isUrgent(endsAt: Date, now: Date = new Date()): boolean {
  const left = endsAt.getTime() - now.getTime();
  return left > 0 && left < HOUR;
}
