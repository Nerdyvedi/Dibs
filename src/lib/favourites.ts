import {
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import { getDb } from '@/lib/firebase';

/**
 * Favourites live at users/{uid}/favourites/{spaceId} — one document per
 * saved space. Keying by space id makes saving a single write and checking a
 * single lookup, with no array to read-modify-write. Saving the same space
 * twice writes the same document, so a retried save never duplicates.
 *
 * Most recently saved first: the Favourites page lists them in that order.
 */
export function watchFavourites(
  uid: string,
  onChange: (spaceIds: string[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'users', uid, 'favourites'), orderBy('savedAt', 'desc')),
    (snapshot) => onChange(snapshot.docs.map((entry) => entry.id)),
    (error) => onError(error),
  );
}

export async function setFavourite(
  uid: string,
  spaceId: string,
  favourited: boolean,
): Promise<void> {
  const entry = doc(getDb(), 'users', uid, 'favourites', spaceId);

  if (favourited) {
    await setDoc(entry, { savedAt: serverTimestamp() });
  } else {
    await deleteDoc(entry);
  }
}
