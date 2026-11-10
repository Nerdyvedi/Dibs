import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type DocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';

import {
  CONCIERGE_STATUSES,
  draftToFields,
  type ConciergeDraft,
  type ConciergeStatus,
} from '@/lib/concierge-model';
import { getDb } from '@/lib/firebase';
import type { EventKind } from '@/types';

export type ConciergeRequest = {
  id: string;
  organizerId: string;
  organizerName: string;
  organizerEmail?: string;
  kind: EventKind;
  occasion: string;
  headcount: number;
  dateISO: string;
  nearLabel?: string;
  nearLat?: number;
  nearLng?: number;
  startMinutes?: number;
  notes?: string;
  status: ConciergeStatus;
  assigneeId?: string | null;
  assigneeName?: string | null;
  createdAt: Date | null;
  updatedAt: Date | null;
  statusChangedAt: Date | null;
};

export type TeamNote = {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: Date | null;
};

export type TeamMember = { uid: string; name: string; email: string | null };

const REQUESTS = 'concierge_requests';

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value ? (value as Timestamp).toDate() : null;
}

function toRequest(snapshot: DocumentSnapshot<DocumentData>): ConciergeRequest {
  const data = snapshot.data() ?? {};
  const status = CONCIERGE_STATUSES.includes(data.status) ? (data.status as ConciergeStatus) : 'submitted';
  return {
    id: snapshot.id,
    organizerId: data.organizerId ?? '',
    organizerName: data.organizerName ?? 'Someone',
    organizerEmail: data.organizerEmail,
    kind: data.kind ?? 'other',
    occasion: data.occasion ?? '',
    headcount: data.headcount ?? 0,
    dateISO: data.dateISO ?? '',
    nearLabel: data.nearLabel,
    nearLat: data.nearLat,
    nearLng: data.nearLng,
    startMinutes: data.startMinutes,
    notes: data.notes,
    status,
    assigneeId: data.assigneeId ?? null,
    assigneeName: data.assigneeName ?? null,
    createdAt: toDate(data.createdAt),
    updatedAt: toDate(data.updatedAt),
    statusChangedAt: toDate(data.statusChangedAt),
  };
}

/** Newest first. Sorted here rather than in the query, to avoid an index. */
function newestFirst(a: ConciergeRequest, b: ConciergeRequest): number {
  return (b.createdAt?.getTime() ?? Infinity) - (a.createdAt?.getTime() ?? Infinity);
}

/**
 * Saves a planner-card request. The caller checks `draftProblems` first; the
 * rules check the same things again, so a bad draft fails here regardless.
 */
export async function submitConciergeRequest(draft: ConciergeDraft, organizer: User): Promise<string> {
  const created = await addDoc(collection(getDb(), REQUESTS), {
    ...draftToFields(draft),
    organizerId: organizer.uid,
    organizerName: (organizer.displayName?.trim() || 'Someone').slice(0, 120),
    ...(organizer.email ? { organizerEmail: organizer.email } : {}),
    status: 'submitted',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    statusChangedAt: serverTimestamp(),
  });
  return created.id;
}

export function watchConciergeRequest(
  id: string,
  onChange: (request: ConciergeRequest | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), REQUESTS, id),
    (snapshot) => onChange(snapshot.exists() ? toRequest(snapshot) : null),
    onError,
  );
}

/** One organizer's requests. */
export function watchMyConciergeRequests(
  uid: string,
  onChange: (requests: ConciergeRequest[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), REQUESTS), where('organizerId', '==', uid)),
    (snapshot) => onChange(snapshot.docs.map(toRequest).sort(newestFirst)),
    onError,
  );
}

/** Every request, for the team console. */
export function watchAllConciergeRequests(
  onChange: (requests: ConciergeRequest[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), REQUESTS),
    (snapshot) => onChange(snapshot.docs.map(toRequest).sort(newestFirst)),
    onError,
  );
}

/** Team: move a request to a new status. */
export async function setConciergeStatus(id: string, status: ConciergeStatus): Promise<void> {
  await updateDoc(doc(getDb(), REQUESTS, id), {
    status,
    updatedAt: serverTimestamp(),
    statusChangedAt: serverTimestamp(),
  });
}

/** Organizer: call the request off. The rules refuse it once booked. */
export async function closeConciergeRequest(id: string): Promise<void> {
  await setConciergeStatus(id, 'closed');
}

/** Team: hand a request to someone on the roster, or to nobody. */
export async function assignConciergeRequest(id: string, member: TeamMember | null): Promise<void> {
  await updateDoc(doc(getDb(), REQUESTS, id), {
    assigneeId: member?.uid ?? null,
    assigneeName: member?.name ?? null,
    updatedAt: serverTimestamp(),
  });
}

export function watchTeamNotes(
  requestId: string,
  onChange: (notes: TeamNote[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), REQUESTS, requestId, 'notes'),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((note) => {
            const data = note.data();
            return {
              id: note.id,
              authorId: data.authorId ?? '',
              authorName: data.authorName ?? 'Team',
              text: data.text ?? '',
              createdAt: toDate(data.createdAt),
            };
          })
          .sort((a, b) => (a.createdAt?.getTime() ?? Infinity) - (b.createdAt?.getTime() ?? Infinity)),
      ),
    onError,
  );
}

export async function addTeamNote(requestId: string, author: User, text: string): Promise<void> {
  await addDoc(collection(getDb(), REQUESTS, requestId, 'notes'), {
    authorId: author.uid,
    authorName: (author.displayName?.trim() || author.email || 'Team').slice(0, 120),
    text: text.trim(),
    createdAt: serverTimestamp(),
  });
}

/** The roster, written by the Team access workflow. */
export function watchTeamRoster(
  onChange: (members: TeamMember[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'team'),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((member) => ({
            uid: member.id,
            name: member.data().name ?? 'Team member',
            email: member.data().email ?? null,
          }))
          .sort((a, b) => a.name.localeCompare(b.name)),
      ),
    onError,
  );
}
