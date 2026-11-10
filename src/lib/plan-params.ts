import type { EventKind, LatLng } from '@/types';

const KINDS: readonly EventKind[] = ['party', 'meeting', 'workshop', 'other'];

/** What the homepage planner card hands the planning flow, in the URL. */
export type PlanParams = {
  /** Event kind: party | meeting | workshop | other. */
  kind?: string;
  /** The occasion as the person picked it, e.g. "Birthday". Becomes the title. */
  occasion?: string;
  near?: string;
  lat?: string;
  lng?: string;
  people?: string;
  /** YYYY-MM-DD. */
  date?: string;
  /** Minutes after midnight. */
  time?: string;
  /** "Anything else?" — budget, food, vibe. */
  notes?: string;
};

export type PlanPrefill = {
  kind?: EventKind;
  title?: string;
  near?: string;
  pin?: LatLng;
  headcount?: number;
  date?: Date;
  startMinutes?: number;
  notes?: string;
};

function one(value: string | string[] | undefined): string {
  return (Array.isArray(value) ? value[0] : (value ?? '')).trim();
}

/**
 * Reads the planner card's answers back out of the URL, dropping anything
 * that does not parse rather than guessing. URLs get edited, shared and
 * truncated, so every field is checked on the way in.
 */
export function readPlanParams(params: {
  [K in keyof PlanParams]?: string | string[];
}): PlanPrefill {
  const out: PlanPrefill = {};

  const kind = one(params.kind);
  if ((KINDS as readonly string[]).includes(kind)) out.kind = kind as EventKind;

  const occasion = one(params.occasion);
  if (occasion && occasion.length <= 60) out.title = occasion;

  const near = one(params.near);
  if (near) out.near = near.slice(0, 200);

  const lat = Number.parseFloat(one(params.lat));
  const lng = Number.parseFloat(one(params.lng));
  if (Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    out.pin = { lat, lng };
  }

  const people = Number.parseInt(one(params.people), 10);
  if (people >= 2 && people <= 1000) out.headcount = people;

  const date = one(params.date).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (date) {
    const parsed = new Date(Number(date[1]), Number(date[2]) - 1, Number(date[3]));
    // Rejects 2026-02-31 and the like, which Date silently rolls over.
    if (parsed.getMonth() === Number(date[2]) - 1) out.date = parsed;
  }

  const time = Number.parseInt(one(params.time), 10);
  if (time >= 0 && time < 24 * 60) out.startMinutes = time;

  const notes = one(params.notes);
  if (notes) out.notes = notes.slice(0, 2000);

  return out;
}
