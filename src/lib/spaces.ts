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
} from 'firebase/firestore';

import { getDb } from '@/lib/firebase';
import type { Space, SpaceCategory, SpaceDraft } from '@/types';

function toSpace(snapshot: QueryDocumentSnapshot<DocumentData>): Space {
  const data = snapshot.data();
  return {
    id: snapshot.id,
    name: data.name ?? '',
    emoji: data.emoji ?? '📍',
    category: (data.category ?? 'cafe') as SpaceCategory,
    neighbourhood: data.neighbourhood ?? '',
    city: data.city ?? '',
    capacity: data.capacity ?? 0,
    fee: data.fee ?? { model: 'free' },
    availability: data.availability ?? '',
    description: data.description ?? '',
    greatFor: data.greatFor ?? [],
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
  onChange: (spaces: Space[]) => void,
  onError: (error: Error) => void,
): () => void {
  const spaces = query(collection(getDb(), 'spaces'), where('city', '==', city));

  return onSnapshot(
    spaces,
    (snapshot) =>
      onChange(snapshot.docs.map(toSpace).sort((a, b) => a.name.localeCompare(b.name))),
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
): Promise<string> {
  const created = await addDoc(collection(getDb(), 'spaces'), {
    ...draft,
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

  return created.id;
}

export async function updateSpace(spaceId: string, changes: Partial<SpaceDraft>): Promise<void> {
  await updateDoc(doc(getDb(), 'spaces', spaceId), {
    ...changes,
    updatedAt: serverTimestamp(),
  });
}
