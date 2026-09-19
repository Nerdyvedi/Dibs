// Relative rather than the usual "@/" alias: this module is covered by tests
// that run under plain Node, which resolves neither the alias nor a JSON
// import without attributes. Metro is happy either way.
import { STREETS } from '../data/philadelphia-streets.ts';

/**
 * Address suggestions from a local list of every street in Philadelphia.
 *
 * Neither geocoder we can reach is a usable type-ahead. Photon does prefix
 * matching, but OpenStreetMap has not mapped most Philadelphia buildings with
 * house numbers — it never offers 2040 Market Street at all, and answers
 * "2040 Market" with "2000 East Norris Street". The city's own register has
 * every address and is exact, but it resolves rather than suggests: it wants
 * nearly the whole street name, so "4823 balt" is a 404 while "4823 baltimore"
 * is a hit.
 *
 * Street *names*, though, are a small fixed set — 4,156 of them — so they can
 * simply live here. Suggestions become instant, exact and free, nothing leaves
 * the browser while someone types, and the city's register is asked exactly
 * once, when a suggestion is chosen, which is the one thing it is good at.
 *
 * Philadelphia-only by construction. That is the intended scope, and an
 * address outside the city has nowhere to come from rather than arriving
 * wrong.
 */

/** Uppercase, single-spaced — the shape the city's list is already in. */
export function normalize(text: string): string {
  return text.trim().toUpperCase().replace(/\s+/g, ' ');
}

export type ParsedInput = {
  /** Leading digits, if they led with a house number. */
  houseNumber: string;
  /** Whatever followed, which is taken to be the street. */
  street: string;
};

/**
 * Split "2040 Market St" into its number and its street.
 *
 * Only a *leading* run of digits counts. "4TH ST" has to stay a street name,
 * or every numbered street in the city becomes a house number.
 */
export function parseAddressInput(text: string): ParsedInput {
  const cleaned = normalize(text);
  const match = cleaned.match(/^(\d+)\s+(.*)$/);
  if (match) return { houseNumber: match[1], street: match[2].trim() };

  // A bare number is a house number with nowhere to live yet.
  if (/^\d+$/.test(cleaned)) return { houseNumber: cleaned, street: '' };

  return { houseNumber: '', street: cleaned };
}

/** Everything but the street type, so "MARKET" matches "MARKET ST". */
function withoutType(street: string): string {
  return street.replace(/\s+\S+$/, '');
}

/**
 * Streets matching what has been typed, best first.
 *
 * Ranked rather than filtered, because "4TH" should offer "4TH ST" before
 * "S 4TH ST" — both are real, and the one starting with what you typed is
 * probably the one meant.
 *
 * Ties go to the more major road. The list arrives ordered by how many
 * centreline segments each street has, so its own order is the tiebreak:
 * "MARKET ST" runs the width of the city, "MARKET SQ" is one block, and
 * alphabetical order would put the square first for no reason at all.
 */
export function matchStreets(query: string, limit = 6): string[] {
  const needle = normalize(query);
  if (needle.length < 2) return [];

  const scored: { street: string; score: number; rank: number }[] = [];

  STREETS.forEach((street, rank) => {
    let score: number;
    if (street.startsWith(needle)) score = 0;
    else if (withoutType(street).startsWith(needle)) score = 1;
    else if (street.includes(` ${needle}`)) score = 2;
    else return;

    scored.push({ street, score, rank });
  });

  return scored
    .sort((a, b) => a.score - b.score || a.rank - b.rank)
    .slice(0, limit)
    .map((entry) => entry.street);
}

export type LocalSuggestion = {
  /** What the person reads, e.g. "2040 Market St". */
  label: string;
  /** What gets sent to the city to confirm, in its own uppercase form. */
  query: string;
};

/** Title case for display; digits are left alone so "4TH" is not "4Th". */
export function tidyCase(text: string): string {
  return text
    .toLowerCase()
    .split(' ')
    .map((word) => (/\d/.test(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

/**
 * Suggestions for what has been typed so far.
 *
 * With a house number, each match becomes a full address. Without one, the
 * streets are offered on their own — typing the street first is a normal way
 * to start, and used to produce nothing at all.
 */
export function suggestLocalAddresses(text: string, limit = 6): LocalSuggestion[] {
  const { houseNumber, street } = parseAddressInput(text);
  if (!street) return [];

  return matchStreets(street, limit).map((match) => {
    const query = houseNumber ? `${houseNumber} ${match}` : match;
    return { label: tidyCase(query), query };
  });
}
