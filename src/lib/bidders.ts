import {
  collection,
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
import type { BidderApplication, BidderStatus } from '@/types';

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value
    ? (value as Timestamp).toDate()
    : null;
}

function toApplication(snapshot: QueryDocumentSnapshot<DocumentData>): BidderApplication {
  const data = snapshot.data();
  return {
    uid: snapshot.id,
    name: data.name ?? '',
    email: data.email ?? '',
    phone: data.phone ?? '',
    status: (data.status ?? 'requested') as BidderStatus,
    requestedAt: toDate(data.requestedAt),
  };
}

/**
 * Whether this person may bid.
 *
 * Live rather than fetched once: an application approved while
 * somebody has the lot open should turn the Request button into a bid
 * box without them reloading and wondering whether it worked.
 */
export function watchBidder(
  uid: string,
  onChange: (application: BidderApplication | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'bidders', uid),
    (snapshot) => onChange(snapshot.exists() ? toApplication(snapshot) : null),
    (error) => onError(error),
  );
}

/** Everyone waiting on a decision, oldest first — the queue is a backlog. */
export function watchBidderQueue(
  status: BidderStatus,
  onChange: (applications: BidderApplication[]) => void,
  onError: (error: Error) => void,
): () => void {
  const applications = query(collection(getDb(), 'bidders'), where('status', '==', status));

  return onSnapshot(
    applications,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map(toApplication)
          .sort((a, b) => (a.requestedAt?.getTime() ?? 0) - (b.requestedAt?.getTime() ?? 0)),
      ),
    (error) => onError(error),
  );
}

/**
 * Apply to bid.
 *
 * The document id is the uid, so applying twice is the same record
 * rather than two. `status` is fixed at 'requested' here and the rules
 * refuse anything else on create — an applicant who could name their
 * own status would be approving themselves.
 */
export async function requestToBid(
  uid: string,
  details: { name: string; email: string; phone: string },
): Promise<void> {
  await setDoc(doc(getDb(), 'bidders', uid), {
    name: details.name.trim(),
    email: details.email.trim(),
    phone: details.phone.trim(),
    status: 'requested',
    requestedAt: serverTimestamp(),
  });
}

/** Approve or decline. Refused by the rules for anyone but an admin. */
export async function decideBidder(uid: string, status: BidderStatus): Promise<void> {
  await updateDoc(doc(getDb(), 'bidders', uid), { status });
}
