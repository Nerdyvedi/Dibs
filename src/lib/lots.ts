import {
  addDoc,
  collection,
  doc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  Timestamp,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { getDb } from '@/lib/firebase';
import {
  biddingOpen,
  extendedEnd,
  minimumBidCents,
  type Bid,
  type Cents,
  type Lot,
  type LotDraft,
  type LotState,
} from '@/types';

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value
    ? (value as Timestamp).toDate()
    : null;
}

function toLot(snapshot: QueryDocumentSnapshot<DocumentData>): Lot {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    artistId: data.artistId ?? '',
    artistName: data.artistName ?? '',
    title: data.title ?? '',
    description: data.description ?? '',
    medium: data.medium ?? '',
    dimensions: data.dimensions ?? '',
    photos: data.photos ?? [],
    city: data.city ?? '',
    startingCents: data.startingCents ?? 0,
    incrementCents: data.incrementCents ?? 0,
    reserveCents: data.reserveCents,
    endsAt: toDate(data.endsAt),
    highestCents: data.highestCents ?? 0,
    highestBidId: data.highestBidId,
    highestBidderId: data.highestBidderId,
    highestBidderName: data.highestBidderName,
    bidCount: data.bidCount ?? 0,
    state: data.state,
    settlement: data.settlement
      ? { ...data.settlement, dueAt: toDate(data.settlement.dueAt) }
      : undefined,
    fulfilment: data.fulfilment,
    payTo: data.payTo,
    threadId: data.threadId,
    createdAt: toDate(data.createdAt),
  };
}

function toBid(snapshot: QueryDocumentSnapshot<DocumentData>): Bid {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    bidderId: data.bidderId ?? '',
    bidderName: data.bidderName ?? 'Someone',
    amountCents: data.amountCents ?? 0,
    placedAt: toDate(data.placedAt),
  };
}

/**
 * Everything up for sale in a city, closing soonest first.
 *
 * Ended lots are kept in the result rather than filtered out — an
 * auction that just closed is the most interesting thing on the page,
 * and hiding the result the moment it happens is how you make a sale
 * feel like it never occurred. Sorted client-side, as elsewhere, to
 * avoid a composite index.
 */
export function watchLots(
  city: string,
  onChange: (lots: Lot[]) => void,
  onError: (error: Error) => void,
): () => void {
  const lots = query(collection(getDb(), 'lots'), where('city', '==', city));

  return onSnapshot(
    lots,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map(toLot)
          .sort((a, b) => (a.endsAt?.getTime() ?? 0) - (b.endsAt?.getTime() ?? 0)),
      ),
    (error) => onError(error),
  );
}

export function watchLot(
  lotId: string,
  onChange: (lot: Lot | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'lots', lotId),
    (snapshot) => onChange(snapshot.exists() ? toLot(snapshot) : null),
    (error) => onError(error),
  );
}

/** Everything one artist has listed, for their profile. */
export function watchLotsByArtist(
  artistId: string,
  onChange: (lots: Lot[]) => void,
  onError: (error: Error) => void,
): () => void {
  const lots = query(collection(getDb(), 'lots'), where('artistId', '==', artistId));

  return onSnapshot(
    lots,
    (snapshot) =>
      onChange(
        snapshot.docs
          .map(toLot)
          .sort((a, b) => (b.endsAt?.getTime() ?? 0) - (a.endsAt?.getTime() ?? 0)),
      ),
    (error) => onError(error),
  );
}

/**
 * The bidding history, highest first.
 *
 * This collection is the truth about who won, not the cache on the lot.
 * Ties — two bids at the same amount, which the rules permit when they
 * race — are broken by who got there first.
 */
export function watchBids(
  lotId: string,
  onChange: (bids: Bid[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'lots', lotId, 'bids'),
    (snapshot) =>
      onChange(
        snapshot.docs.map(toBid).sort((a, b) => {
          if (a.amountCents !== b.amountCents) return b.amountCents - a.amountCents;
          return (a.placedAt?.getTime() ?? 0) - (b.placedAt?.getTime() ?? 0);
        }),
      ),
    (error) => onError(error),
  );
}

export async function createLot(
  draft: LotDraft,
  artist: { uid: string; name: string },
): Promise<string> {
  const created = await addDoc(collection(getDb(), 'lots'), {
    ...draft,
    endsAt: draft.endsAt ? Timestamp.fromDate(draft.endsAt) : null,
    artistId: artist.uid,
    artistName: artist.name,
    photos: [],
    highestCents: 0,
    bidCount: 0,
    // Every listing joins the queue. The rules enforce this too — it is
    // the difference between review and decoration.
    state: 'pending',
    createdAt: serverTimestamp(),
  });
  return created.id;
}

/** Written after upload, since a lot has no id to store photos under until it exists. */
export async function setLotPhotos(lotId: string, photos: string[]): Promise<void> {
  await updateDoc(doc(getDb(), 'lots', lotId), { photos });
}

export class BidRejected extends Error {}

/**
 * Place a bid.
 *
 * Two writes, deliberately not a transaction. The security rules verify
 * the new high by `get`ting the bid document it names, and rules read
 * committed state — inside a transaction the bid would not exist yet,
 * so the check could never pass. Writing the bid first and then moving
 * the cache is what makes the rule enforceable, and the rule is what
 * stops someone parking a lot at a million dollars they never bid.
 *
 * So the bid is the commitment and the lot is a cache. If the second
 * write loses a race it is left alone: two bidders at the same amount
 * means the cache already says that amount, and anyone bidding higher
 * will correct it on the way past. The winner is read from the bids.
 */
export async function placeBid(
  lot: Lot,
  bidder: { uid: string; name: string },
  amountCents: Cents,
): Promise<void> {
  if (!lot.endsAt) throw new BidRejected('This lot has no closing time yet.');
  if (lot.state === 'pending') throw new BidRejected('This listing is still being reviewed.');
  if (!biddingOpen(lot)) throw new BidRejected('Bidding has closed on this lot.');
  if (lot.artistId === bidder.uid) throw new BidRejected('You cannot bid on your own work.');

  const minimum = minimumBidCents(lot);
  if (amountCents < minimum) {
    throw new BidRejected('Somebody has already bid at least that much.');
  }

  const bidRef = doc(collection(getDb(), 'lots', lot.id, 'bids'));
  await setDoc(bidRef, {
    bidderId: bidder.uid,
    bidderName: bidder.name,
    amountCents,
    placedAt: serverTimestamp(),
  });

  const nextEnd = extendedEnd(lot.endsAt);
  try {
    await updateDoc(doc(getDb(), 'lots', lot.id), {
      highestCents: amountCents,
      highestBidId: bidRef.id,
      highestBidderId: bidder.uid,
      highestBidderName: bidder.name,
      bidCount: lot.bidCount + 1,
      endsAt: Timestamp.fromDate(nextEnd),
    });
  } catch {
    // Lost the race to a simultaneous bid. The bid above is committed
    // and counts; only the cached summary is behind, and the next bid
    // past this amount repairs it.
  }
}

/**
 * Move a lot through approval or settlement.
 *
 * Who may make which move is decided by the rules, not here: an artist
 * can only confirm payment, everything else is an admin. This function
 * is happy to ask for anything — the server says no.
 */
export async function updateLotState(lotId: string, state: LotState): Promise<void> {
  await updateDoc(doc(getDb(), 'lots', lotId), { state });
}
