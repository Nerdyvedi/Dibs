import { collection, deleteDoc, doc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore';

import { getDb } from '@/lib/firebase';

/**
 * Favourites live at users/{uid}/favourites/{spaceId} — one empty document per
 * saved space. Keying by space id makes saving a single write and checking a
 * single lookup, with no array to read-modify-write.
 */
export function watchFavourites(
  uid: string,
  onChange: (spaceIds: string[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'users', uid, 'favourites'),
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
