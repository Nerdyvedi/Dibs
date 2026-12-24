import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';

import { getDb } from '@/lib/firebase';
import type { Claim, EventDraft, EventVisibility, SpaceEvent } from '@/types';

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value
    ? (value as Timestamp).toDate()
    : null;
}

function toEvent(snapshot: QueryDocumentSnapshot<DocumentData>): SpaceEvent {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    title: data.title ?? '',
    description: data.description ?? '',
    organizerId: data.organizerId ?? '',
    organizerName: data.organizerName ?? '',
    venueId: data.venueId,
    venueName: data.venueName,
    neighbourhood: data.neighbourhood ?? '',
    city: data.city ?? '',
    date: data.date ?? '',
    dateISO: data.dateISO ?? '',
    time: data.time ?? '',
    startMinutes: data.startMinutes,
    durationHours: data.durationHours,
    kind: data.kind,
    nearLabel: data.nearLabel,
    nearLat: data.nearLat,
    nearLng: data.nearLng,
    wantedCategories: data.wantedCategories,
    wantedVendors: data.wantedVendors,
    stage: data.stage,
    capacity: data.capacity ?? 0,
    ticketPrice: data.ticketPrice,
    visibility: (data.visibility ?? 'public') as EventVisibility,
    photoUrl: data.photoUrl,
    threadId: data.threadId,
    createdAt: toDate(data.createdAt),
  };
}

function toClaim(snapshot: QueryDocumentSnapshot<DocumentData>): Claim {
  const data = snapshot.data();
  return {
    uid: snapshot.id,
    name: data.name ?? 'Someone',
    claimedAt: toDate(data.claimedAt),
  };
}

/**
 * What's on in a city, soonest first.
 *
 * Invite-only events are filtered here as well as in the rules: they are
 * readable by anyone with the link, but they never appear in a listing.
 * Sorting happens client-side to avoid a composite index, as elsewhere.
 */
export function watchPublicEvents(
  city: string,
  onChange: (events: SpaceEvent[]) => void,
  onError: (error: Error) => void,
): () => void {
  const events = query(
    collection(getDb(), 'events'),
    where('city', '==', city),
    where('visibility', '==', 'public'),
  );

  const today = new Date().toISOString().slice(0, 10);

  return onSnapshot(
    events,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map(toEvent)
          // Past events stay in the database — attendees need their history —
          // but nobody wants them in discovery.
          .filter((event) => event.dateISO >= today)
          .sort((a, b) => a.dateISO.localeCompare(b.dateISO)),
      ),
    (error) => onError(error),
  );
}

export function watchEvent(
  eventId: string,
  onChange: (event: SpaceEvent | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'events', eventId),
    (snapshot) => onChange(snapshot.exists() ? toEvent(snapshot) : null),
    (error) => onError(error),
  );
}

/** Everything one organizer is running, for their profile and dashboard. */
export function watchEventsByOrganizer(
  organizerId: string,
  onChange: (events: SpaceEvent[]) => void,
  onError: (error: Error) => void,
): () => void {
  const events = query(collection(getDb(), 'events'), where('organizerId', '==', organizerId));

  return onSnapshot(
    events,
    (snapshot) => onChange(snapshot.docs.map(toEvent).sort((a, b) => a.dateISO.localeCompare(b.dateISO))),
    (error) => onError(error),
  );
}

/**
 * What an organiser has published, as anyone else sees it on their profile:
 * public events only, newest first. Invite-only events are reachable by
 * their link and nothing else, so they never appear here.
 */
export function watchPublishedEventsByOrganizer(
  organizerId: string,
  onChange: (events: SpaceEvent[]) => void,
  onError: (error: Error) => void,
): () => void {
  const events = query(
    collection(getDb(), 'events'),
    where('organizerId', '==', organizerId),
    where('visibility', '==', 'public'),
  );

  return onSnapshot(
    events,
    (snapshot) =>
      onChange(snapshot.docs.map(toEvent).sort((a, b) => b.dateISO.localeCompare(a.dateISO))),
    (error) => onError(error),
  );
}

/**
 * How many public events each organiser has published, keyed by uid, for
 * the counts on Discover Organisers. One read of the public events rather
 * than one per organiser card.
 */
export function watchPublishedEventCounts(
  onChange: (counts: Record<string, number>) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'events'), where('visibility', '==', 'public')),
    (snapshot) => {
      const counts: Record<string, number> = {};
      for (const d of snapshot.docs) {
        const organizerId = d.data().organizerId;
        if (typeof organizerId === 'string' && organizerId) {
          counts[organizerId] = (counts[organizerId] ?? 0) + 1;
        }
      }
      onChange(counts);
    },
    (error) => onError(error),
  );
}

export async function createEvent(draft: EventDraft): Promise<string> {
  const created = await addDoc(collection(getDb(), 'events'), {
    ...draft,
    createdAt: serverTimestamp(),
  });
  return created.id;
}

export async function updateEvent(eventId: string, changes: Partial<EventDraft>): Promise<void> {
  await updateDoc(doc(getDb(), 'events', eventId), changes);
}

/**
 * Who is coming.
 *
 * The count is derived from this collection rather than kept as a number on
 * the event. A counter would have to be writable by every attendee to be
 * incremented, which means writable by anyone at all — and would drift the
 * first time two people claimed at once. Reading the documents is exact, live,
 * and fine at the scale of a room.
 */
export function watchClaims(
  eventId: string,
  onChange: (claims: Claim[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'events', eventId, 'claims'),
    (snapshot) => onChange(snapshot.docs.map(toClaim)),
    (error) => onError(error),
  );
}

/** Keyed by uid, so claiming twice is the same document rather than two places. */
export async function claimPlace(
  eventId: string,
  attendee: { uid: string; name: string },
): Promise<void> {
  await setDoc(doc(getDb(), 'events', eventId, 'claims', attendee.uid), {
    name: attendee.name,
    claimedAt: serverTimestamp(),
  });
}

export async function releasePlace(eventId: string, uid: string): Promise<void> {
  await deleteDoc(doc(getDb(), 'events', eventId, 'claims', uid));
}
