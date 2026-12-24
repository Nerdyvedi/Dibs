import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { deleteObject, getDownloadURL, ref, uploadBytesResumable } from 'firebase/storage';

import { getDb, getStorageInstance } from '@/lib/firebase';
import { toVenueDraft, type VenueDraft } from '@/lib/new-venue-model';
import { OnboardingFailure, publishListing } from '@/lib/onboarding';
import { compressPhoto } from '@/lib/photos';
import type { VenueImage } from '@/lib/venues';

/**
 * A host's venue drafts (listing_drafts/{venueId}), private to them under the
 * Firestore rules and saved as they type. Publishing goes through the
 * publishListing function, which is the only thing that writes a listing.
 */

export type SavedDraft = {
  venueId: string;
  draft: VenueDraft;
  /** 1-based step the host was last on. */
  step: number;
  updatedAt: Date | null;
};

function toDate(value: unknown): Date | null {
  return value && typeof value === 'object' && 'toDate' in value && typeof value.toDate === 'function'
    ? value.toDate()
    : null;
}

function toSaved(venueId: string, data: Record<string, unknown>): SavedDraft {
  return {
    venueId,
    draft: toVenueDraft(data),
    step: typeof data.step === 'number' ? data.step : 1,
    updatedAt: toDate(data.updatedAt),
  };
}

/** This host's unpublished drafts, most recently touched first. */
export function watchMyDrafts(
  uid: string,
  onChange: (drafts: SavedDraft[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'listing_drafts'), where('ownerId', '==', uid)),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter((d) => d.data().status === 'draft')
          .map((d) => toSaved(d.id, d.data()))
          .sort((a, b) => (b.updatedAt?.getTime() ?? 0) - (a.updatedAt?.getTime() ?? 0)),
      ),
    onError,
  );
}

export type LoadedDraft =
  | { state: 'draft'; saved: SavedDraft }
  | { state: 'published' }
  | { state: 'missing' };

export async function loadDraft(venueId: string): Promise<LoadedDraft> {
  const snapshot = await getDoc(doc(getDb(), 'listing_drafts', venueId));
  if (!snapshot.exists()) return { state: 'missing' };
  const data = snapshot.data();
  if (data.status === 'published') return { state: 'published' };
  return { state: 'draft', saved: toSaved(snapshot.id, data) };
}

/**
 * Saves the whole draft. `create` is true for the first save of a new draft,
 * which is the only write allowed to set createdAt.
 */
export async function saveDraft(
  uid: string,
  venueId: string,
  draft: VenueDraft,
  step: number,
  create: boolean,
): Promise<void> {
  await setDoc(
    doc(getDb(), 'listing_drafts', venueId),
    {
      ...draft,
      ownerId: uid,
      status: 'draft',
      step,
      updatedAt: serverTimestamp(),
      ...(create ? { createdAt: serverTimestamp() } : {}),
    },
    { merge: true },
  );
}

/** Deletes a draft and, best effort, the photos uploaded for it. */
export async function deleteDraft(venueId: string, photos: readonly VenueImage[]): Promise<void> {
  await deleteDoc(doc(getDb(), 'listing_drafts', venueId));
  await Promise.all(photos.map((photo) => deleteUploadedPhoto(photo)));
}

/** Best effort: a stray file costs a few kilobytes, never the host's progress. */
export async function deleteUploadedPhoto(photo: VenueImage): Promise<void> {
  if (photo.kind !== 'upload') return;
  try {
    await deleteObject(ref(getStorageInstance(), photo.path));
  } catch {
    // Already gone, or the network dropped: either way nothing to tell the host.
  }
}

/**
 * Compresses and uploads one photo for a venue, reporting progress from 0
 * to 1. Same place and rules as the Edit listing upload: under the host's own
 * folder for this venue, which is what the storage rules and publishListing
 * both check.
 */
export async function uploadVenuePhoto(
  uid: string,
  venueId: string,
  localUri: string,
  onProgress: (fraction: number) => void,
): Promise<VenueImage> {
  let blob: Blob;
  try {
    const compressed = await compressPhoto(localUri);
    blob = await (await fetch(compressed)).blob();
  } catch {
    throw new Error('That file couldn’t be read as a photo. Try a JPEG, PNG or WebP.');
  }
  if (blob.size >= 5 * 1024 * 1024) throw new Error('That photo is too large. Try one under 5 MB.');

  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `listings/${uid}/${venueId}/${name}.jpg`;
  const storageRef = ref(getStorageInstance(), path);
  try {
    const task = uploadBytesResumable(storageRef, blob, { contentType: 'image/jpeg' });
    await new Promise<void>((resolve, reject) => {
      task.on(
        'state_changed',
        (snap) => onProgress(snap.totalBytes ? snap.bytesTransferred / snap.totalBytes : 0),
        reject,
        () => resolve(),
      );
    });
    return { kind: 'upload', path, url: await getDownloadURL(storageRef) };
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    if (code === 'storage/unauthorized') {
      throw new Error('You don’t have permission to add photos to this venue.');
    }
    throw new Error('The upload didn’t finish. Check your connection and try again.');
  }
}

export { OnboardingFailure, publishListing };
