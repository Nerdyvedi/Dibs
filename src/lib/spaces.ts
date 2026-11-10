import {
  Timestamp,
  addDoc,
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type DocumentData,
  type QueryDocumentSnapshot,
} from 'firebase/firestore';

import { EMPTY_AVAILABILITY, parseLegacyAvailability } from '@/lib/availability';
import { getDb } from '@/lib/firebase';
import type { Exclusivity, Space, SpaceAddress, SpaceCategory, SpaceDraft } from '@/types';

/** Two decimal places — roughly a kilometre, and roughly a neighbourhood. */
function blur(coordinate: number): number {
  return Math.round(coordinate * 100) / 100;
}

/**
 * A space's categories, main one first, never empty.
 *
 * Listings written before a space could be several things only have
 * `category`; newer ones have both, and `categories` wins if they disagree.
 */
export function readCategories(data: DocumentData): SpaceCategory[] {
  const list = Array.isArray(data.categories)
    ? (data.categories.filter((value: unknown) => typeof value === 'string') as SpaceCategory[])
    : [];
  if (list.length > 0) return list;
  return [(data.category ?? 'cafe') as SpaceCategory];
}

function toIso(value: unknown): string | undefined {
  if (value instanceof Timestamp) return value.toDate().toISOString();
  if (typeof value === 'string') return value;
  return undefined;
}

function toSpace(snapshot: QueryDocumentSnapshot<DocumentData>): Space {
  const data = snapshot.data();
  const categories = readCategories(data);
  const ownerConfirmedAt = toIso(data.ownerConfirmedAt);
  return {
    id: snapshot.id,
    name: data.name ?? '',
    emoji: data.emoji ?? '📍',
    category: categories[0],
    categories,
    ...(ownerConfirmedAt ? { ownerConfirmedAt } : {}),
    // Left undefined when absent rather than defaulted — see the field's note.
    ...(data.exclusivity ? { exclusivity: data.exclusivity as Exclusivity } : {}),
    neighbourhood: data.neighbourhood ?? '',
    ...(typeof data.approxLat === 'number' ? { approxLat: data.approxLat } : {}),
    ...(typeof data.approxLng === 'number' ? { approxLng: data.approxLng } : {}),
    city: data.city ?? '',
    capacity: data.capacity ?? 0,
    fee: data.fee ?? { model: 'free' },
    // Listings written before availability was structured stored a string.
    availability:
      typeof data.availability === 'string'
        ? parseLegacyAvailability(data.availability)
        : (data.availability ?? EMPTY_AVAILABILITY),
    description: data.description ?? '',
    greatFor: data.greatFor ?? [],
    // Listings written before galleries stored a single photoUrl.
    photos: data.photos ?? (data.photoUrl ? [data.photoUrl] : []),
    bookedDates: data.bookedDates ?? [],
    ownerId: data.ownerId ?? '',
    owner: data.owner ?? {
      id: data.ownerId ?? '',
      name: 'Host',
      avatarEmoji: '🙂',
      title: '',
      joined: '',
      vibes: [],
    },
  };
}

/**
 * Live list of spaces in a city. Returns an unsubscribe function.
 *
 * Sorting and category filtering happen client-side on purpose: adding
 * `orderBy` to a `where` query would require a composite index, which is a
 * console step for whoever sets the project up. A city's listings are a small
 * set, so sorting here costs nothing and switching filters stays instant.
 */
export function watchSpaces(
  city: string,
  onChange: (spaces: Space[], fromCache: boolean) => void,
  onError: (error: Error) => void,
): () => void {
  const spaces = query(collection(getDb(), 'spaces'), where('city', '==', city));

  return onSnapshot(
    spaces,
    (snapshot) =>
      onChange(
        snapshot.docs.map(toSpace).sort((a, b) => a.name.localeCompare(b.name)),
        snapshot.metadata.fromCache,
      ),
    (error) => onError(error),
  );
}

/** Live list of the listings a host controls. */
export function watchSpacesByOwner(
  ownerId: string,
  onChange: (spaces: Space[]) => void,
  onError: (error: Error) => void,
): () => void {
  const spaces = query(collection(getDb(), 'spaces'), where('ownerId', '==', ownerId));

  return onSnapshot(
    spaces,
    (snapshot) => onChange(snapshot.docs.map(toSpace)),
    (error) => onError(error),
  );
}

export function watchSpace(
  spaceId: string,
  onChange: (space: Space | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'spaces', spaceId),
    (snapshot) => onChange(snapshot.exists() ? toSpace(snapshot) : null),
    (error) => onError(error),
  );
}

export async function createSpace(
  draft: SpaceDraft,
  owner: { uid: string; name: string; avatarEmoji: string },
  address?: SpaceAddress,
): Promise<string> {
  const created = await addDoc(collection(getDb(), 'spaces'), {
    ...draft,
    // Whoever creates a listing through the app is the person running it, so
    // it is confirmed from the start. Seeded listings never pass through here.
    ownerConfirmedAt: serverTimestamp(),
    // A blurred copy of the private pin, so an organizer can search "near
    // campus" without the listing publishing anyone's door. Two decimals is
    // about a kilometre: enough to rank by distance, not enough to find a
    // house. See Space.approxLat.
    ...(address?.lat != null && address?.lng != null
      ? { approxLat: blur(address.lat), approxLng: blur(address.lng) }
      : {}),
    ownerId: owner.uid,
    owner: {
      id: owner.uid,
      name: owner.name,
      avatarEmoji: owner.avatarEmoji,
      title: `Host, ${draft.name}`,
      joined: `Joined ${new Date().getFullYear()}`,
      vibes: [],
    },
    updatedAt: serverTimestamp(),
  });

  if (address) {
    await setSpaceAddress(created.id, address);
  }

  return created.id;
}

/**
 * Saves changes to a listing.
 *
 * Pass `confirmedByOwner` only when the signed-in person is the listing's
 * owner: saving it is them vouching that the details and availability are
 * current, which is what flips the card to "Accepting inquiries".
 */
export async function updateSpace(
  spaceId: string,
  changes: Partial<SpaceDraft>,
  { confirmedByOwner = false }: { confirmedByOwner?: boolean } = {},
): Promise<void> {
  await updateDoc(doc(getDb(), 'spaces', spaceId), {
    ...changes,
    ...(confirmedByOwner ? { ownerConfirmedAt: serverTimestamp() } : {}),
    updatedAt: serverTimestamp(),
  });
}

/**
 * Photos are stored as an ordered array rather than a set, because the order
 * is meaningful: the first is the cover that appears on the browse card.
 * Reordering and removal therefore rewrite the whole array instead of using
 * arrayUnion / arrayRemove.
 */
export async function setSpacePhotos(spaceId: string, photos: string[]): Promise<void> {
  await updateDoc(doc(getDb(), 'spaces', spaceId), { photos, updatedAt: serverTimestamp() });
}

/**
 * Marks a date as taken. Called by the host when approving, so the write is
 * authorized by their ownership of the listing.
 */
export async function markDateBooked(spaceId: string, dateISO: string): Promise<void> {
  await updateDoc(doc(getDb(), 'spaces', spaceId), { bookedDates: arrayUnion(dateISO) });
}

/** Frees a date again, for a booking that falls through. */
export async function releaseDate(spaceId: string, dateISO: string): Promise<void> {
  await updateDoc(doc(getDb(), 'spaces', spaceId), { bookedDates: arrayRemove(dateISO) });
}

/**
 * The street address lives at spaces/{id}/private/address, which the rules
 * restrict to the host. Organizers get it copied onto their thread when their
 * request is approved — see revealAddress in lib/threads.
 */
export async function setSpaceAddress(spaceId: string, address: SpaceAddress): Promise<void> {
  await setDoc(doc(getDb(), 'spaces', spaceId, 'private', 'address'), address);
}

export async function getSpaceAddress(spaceId: string): Promise<SpaceAddress | null> {
  const snapshot = await getDoc(doc(getDb(), 'spaces', spaceId, 'private', 'address'));
  return snapshot.exists() ? (snapshot.data() as SpaceAddress) : null;
}

/** Live address for the host editing their own listing. */
export function watchSpaceAddress(
  spaceId: string,
  onChange: (address: SpaceAddress | null) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'spaces', spaceId, 'private', 'address'),
    (snapshot) => onChange(snapshot.exists() ? (snapshot.data() as SpaceAddress) : null),
    // A non-host reading this is expected to be denied; treat it as absent
    // rather than surfacing an error.
    () => onChange(null),
  );
}
