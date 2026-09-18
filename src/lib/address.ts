import type { SpaceAddress } from '@/types';

/**
 * One line an organizer can read on their phone while standing outside.
 *
 * Notes come last and are the part people actually need — "buzzer marked
 * Kiln", "round the back" — so they are never dropped even when the rest is
 * thin.
 */
export function formatAddress(address: SpaceAddress): string {
  const street = [address.line1, address.line2].filter(Boolean).join(', ');
  return [street, address.postalCode, address.notes].filter(Boolean).join(' · ');
}

/**
 * Whether this is enough to find the door.
 *
 * A street name with no number is the failure worth catching: it looks like a
 * filled-in field and puts someone on the wrong block. Returns the reason so
 * the step can say it, rather than a bare false.
 */
export function addressIssue(line1: string, postalCode: string): string | null {
  const street = line1.trim();
  if (!street) return 'Add the street address — organizers only see it once you approve them.';
  if (!/\d/.test(street)) return 'Include the street number, so this points at your door.';

  const zip = postalCode.trim();
  if (!zip) return 'Add the ZIP code.';
  if (!/^\d{5}$/.test(zip)) return 'A ZIP code is five digits.';

  return null;
}
