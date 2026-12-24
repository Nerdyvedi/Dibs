import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';

import { formatAddress } from '@/lib/address';
import { getDb } from '@/lib/firebase';
import { getSpaceAddress, markDateBooked, releaseDate } from '@/lib/spaces';
import type { Message, RequestStatus, Space, SpaceRequest, Thread } from '@/types';

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value
    ? (value as Timestamp).toDate()
    : null;
}

function toThread(snapshot: QueryDocumentSnapshot<DocumentData>): Thread {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    origin: data.origin === 'profile' ? 'profile' : 'request',
    spaceId: data.spaceId ?? '',
    spaceName: data.spaceName ?? '',
    spaceEmoji: data.spaceEmoji ?? '📍',
    organizerId: data.organizerId ?? '',
    organizerName: data.organizerName ?? 'Organizer',
    ownerId: data.ownerId ?? '',
    ownerName: data.ownerName ?? 'Host',
    participantIds: data.participantIds ?? [],
    status: (data.status ?? 'new') as RequestStatus,
    request: data.request ? (data.request as SpaceRequest) : undefined,
    lastMessage: data.lastMessage ?? '',
    address: data.address,
    eventId: data.eventId,
    updatedAt: toDate(data.updatedAt),
  };
}

function toMessage(snapshot: QueryDocumentSnapshot<DocumentData>): Message {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    body: data.body ?? '',
    authorId: data.authorId ?? '',
    authorName: data.authorName ?? '',
    sentAt: toDate(data.sentAt),
  };
}

/**
 * Every thread the user is part of, on either side. One query serves both the
 * organizer's outbox and the host's inbox — which side they're on is decided
 * per thread by comparing uid to ownerId.
 */
export function watchThreads(
  uid: string,
  onChange: (threads: Thread[]) => void,
  onError: (error: Error) => void,
): () => void {
  const threads = query(
    collection(getDb(), 'threads'),
    where('participantIds', 'array-contains', uid),
  );

  // Sorted here rather than with orderBy, which would need a composite index.
  return onSnapshot(
    threads,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map(toThread)
          .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)),
      ),
    (error) => onError(error),
  );
}

export function watchThread(
  threadId: string,
  onChange: (thread: Thread | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'threads', threadId),
    (snapshot) => onChange(snapshot.exists() ? toThread(snapshot) : null),
    (error) => onError(error),
  );
}

export function watchMessages(
  threadId: string,
  onChange: (messages: Message[]) => void,
  onError: (error: Error) => void,
): () => void {
  const messages = query(
    collection(getDb(), 'threads', threadId, 'messages'),
    orderBy('sentAt', 'asc'),
  );

  return onSnapshot(
    messages,
    (snapshot) => onChange(snapshot.docs.map(toMessage)),
    (error) => onError(error),
  );
}

/**
 * Opens a conversation by sending a structured request to a space's host.
 * The organizer's own details are denormalized onto the thread so the host's
 * inbox renders from one read.
 */
export async function createThread(
  space: Space,
  request: Omit<SpaceRequest, 'id' | 'status'>,
  organizer: { uid: string; name: string },
): Promise<string> {
  const created = await addDoc(collection(getDb(), 'threads'), {
    spaceId: space.id,
    spaceName: space.name,
    spaceEmoji: space.emoji,
    organizerId: organizer.uid,
    organizerName: organizer.name,
    ownerId: space.ownerId,
    ownerName: space.owner.name,
    participantIds: [organizer.uid, space.ownerId],
    origin: 'request',
    status: 'new' satisfies RequestStatus,
    request: { ...request, id: 'request', status: 'new' },
    lastMessage: request.title,
    updatedAt: serverTimestamp(),
  });

  return created.id;
}

export async function sendMessage(
  threadId: string,
  body: string,
  author: { uid: string; name: string },
): Promise<void> {
  await addDoc(collection(getDb(), 'threads', threadId, 'messages'), {
    body,
    authorId: author.uid,
    authorName: author.name,
    sentAt: serverTimestamp(),
  });

  // Keep the inbox preview and ordering current. A message from the organizer
  // on an untouched request moves it to "pending" — the host has been nudged
  // but hasn't decided.
  await updateDoc(doc(getDb(), 'threads', threadId), {
    lastMessage: body,
    updatedAt: serverTimestamp(),
  });
}

export async function setThreadStatus(threadId: string, status: RequestStatus): Promise<void> {
  await updateDoc(doc(getDb(), 'threads', threadId), {
    status,
    'request.status': status,
    updatedAt: serverTimestamp(),
  });
}

/**
 * Approving is where the street address changes hands. It lives in a private
 * subcollection only the host can read, so it is copied onto the thread at the
 * moment the host agrees — the organizer learns where to go, and the address
 * stays off the public listing.
 */
export async function approveThread(
  threadId: string,
  spaceId: string,
  dateISO?: string,
): Promise<void> {
  const address = await getSpaceAddress(spaceId);
  const formatted = address ? formatAddress(address) : undefined;

  await updateDoc(doc(getDb(), 'threads', threadId), {
    status: 'approved' satisfies RequestStatus,
    'request.status': 'approved',
    ...(formatted ? { address: formatted } : {}),
    updatedAt: serverTimestamp(),
  });

  // Take the date off the listing's calendar so nobody else asks for it.
  if (dateISO) {
    await markDateBooked(spaceId, dateISO);
  }
}

/** Links the published event back to the conversation it came out of. */
export async function attachEvent(threadId: string, eventId: string): Promise<void> {
  await updateDoc(doc(getDb(), 'threads', threadId), { eventId });
}

/** Declining after an approval puts the date back. */
export async function declineThread(
  threadId: string,
  spaceId: string,
  dateISO: string | undefined,
  wasApproved: boolean,
): Promise<void> {
  await setThreadStatus(threadId, 'declined');
  if (wasApproved && dateISO) {
    await releaseDate(spaceId, dateISO);
  }
}
