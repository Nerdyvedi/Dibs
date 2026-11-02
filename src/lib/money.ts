import type { Cents } from '@/types';

/**
 * Money in and out of integer cents.
 *
 * Hand-rolled rather than `Intl.NumberFormat` because this has to give
 * the same answer on Hermes, on web, and inside a test runner with no
 * ICU data — and a price that renders differently on two platforms is
 * the kind of bug nobody reports, they just stop trusting the number.
 */

/** Group the integer part: 1200 -> "1,200". */
function withThousands(whole: string): string {
  return whole.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
}

/**
 * "$120", "$120.50", "$1,200".
 *
 * Whole dollars drop the ".00": auction bids are overwhelmingly round
 * numbers, and "$120.00" reads like a receipt rather than an offer.
 */
export function formatCents(cents: Cents): string {
  const safe = Math.max(0, Math.round(cents));
  const dollars = Math.floor(safe / 100);
  const remainder = safe % 100;
  const whole = withThousands(String(dollars));
  return remainder === 0 ? `$${whole}` : `$${whole}.${String(remainder).padStart(2, '0')}`;
}

/**
 * What someone typed into a bid box, as cents.
 *
 * Returns null for anything it cannot read, so the caller decides what
 * to say about it. Accepts a leading $, thousands commas and spaces,
 * because people type money the way they write it — refusing "$1,200"
 * on a bid form is a tantrum, not validation.
 *
 * More than two decimal places is rejected rather than rounded: silently
 * turning someone's 120.999 into $121.00 is inventing a bid they did not
 * make.
 */
export function parseDollarsToCents(input: string): Cents | null {
  const cleaned = input.trim().replace(/^\$/, '').replace(/,/g, '').replace(/\s/g, '');
  if (!/^\d+(\.\d{1,2})?$/.test(cleaned)) return null;

  const [whole, fraction = ''] = cleaned.split('.');
  const cents = Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
  return Number.isSafeInteger(cents) ? cents : null;
}
