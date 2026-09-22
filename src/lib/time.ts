/**
 * Clock arithmetic and the words for it.
 *
 * Separate from the TimeRange component it started in, for two reasons: it is
 * pure, so it is worth testing, and Node's type stripping cannot import a
 * .tsx file — a test could not reach these while they lived next to JSX.
 *
 * Everything here is minutes since midnight. No dates, no timezones: an event
 * starting at 7pm starts at 7pm wherever the person reading it happens to be.
 */

/** Half-hour steps from 8am to 11pm — the hours anyone runs an event in. */
export const START_TIMES = Array.from({ length: 31 }, (_, index) => 8 * 60 + index * 30);

const MINUTES_IN_DAY = 24 * 60;

export function formatTime(minutes: number): string {
  const hour = Math.floor(minutes / 60);
  const minute = minutes % 60;
  const suffix = hour >= 12 ? 'pm' : 'am';
  const display = hour % 12 === 0 ? 12 : hour % 12;
  return minute === 0 ? `${display}${suffix}` : `${display}:${minute}${suffix}`;
}

/** "6:30pm – 9pm", the shape the request card already expects. */
export function formatRange(start: number, end: number): string {
  return `${formatTime(start)} – ${formatTime(end)}`;
}

/** "2 hours", "1½ hours" — halves read better as a glyph than as ".5". */
export function formatDuration(hours: number): string {
  if (hours === 1) return '1 hour';
  if (!Number.isInteger(hours)) return `${Math.floor(hours)}½ hours`;
  return `${hours} hours`;
}

/**
 * A start plus a length, as the window it describes.
 *
 * Wraps past midnight rather than running off the end of the clock: an event
 * starting at 11pm and lasting three hours finishes at 2am, and "26:00" is not
 * a time anybody recognises.
 */
export function formatWindow(startMinutes: number, hours: number): string {
  return formatRange(startMinutes, (startMinutes + hours * 60) % MINUTES_IN_DAY);
}
