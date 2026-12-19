import {
  collection,
  doc,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';

import { getDb, getStorageInstance } from '@/lib/firebase';
import { toListing, type Listing } from '@/lib/listing-model';
import { compressPhoto } from '@/lib/photos';
import { toVenueRecord, type VenueRecord } from '@/lib/venue-records';
import type { VenueImage } from '@/lib/venues';

/**
 * Reading claimed listings, the owner's notifications, and uploading listing
 * photos. Listings are written only by the onboarding functions — see
 * onboarding.ts — so there are no listing writes here.
 */

/** Every claimed listing. Public, and few: one per venue that has joined. */
export function watchListings(
  onChange: (listings: Listing[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'listings'),
    (snapshot) => onChange(snapshot.docs.map((d) => toListing(d.id, d.data()))),
    onError,
  );
}

/** The Dibs team's venue records: public, and written only by the admin portal. */
export function watchVenueRecords(
  onChange: (records: VenueRecord[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    collection(getDb(), 'venues'),
    (snapshot) => onChange(snapshot.docs.map((d) => toVenueRecord(d.id, d.data()))),
    onError,
  );
}

/** The listings this account owns. */
export function watchMyListings(
  uid: string,
  onChange: (listings: Listing[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'listings'), where('ownerId', '==', uid)),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((d) => toListing(d.id, d.data()))
          .sort((a, b) => a.name.localeCompare(b.name, 'en')),
      ),
    onError,
  );
}

export function watchListing(
  venueId: string,
  onChange: (listing: Listing | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'listings', venueId),
    (snapshot) => onChange(snapshot.exists() ? toListing(snapshot.id, snapshot.data()) : null),
    onError,
  );
}

export type PortalNotification = {
  id: string;
  kind: 'welcome';
  venueId: string;
};

/** Notifications not yet dismissed, newest first. */
export function watchNotifications(
  uid: string,
  onChange: (notifications: PortalNotification[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'users', uid, 'notifications'), orderBy('createdAt', 'desc')),
    (snapshot) =>
      onChange(
        snapshot.docs
          .filter((d) => !d.data().dismissedAt && d.data().kind === 'welcome')
          .map((d) => ({ id: d.id, kind: 'welcome', venueId: String(d.data().venueId ?? '') })),
      ),
    onError,
  );
}

export async function dismissNotification(uid: string, id: string): Promise<void> {
  await updateDoc(doc(getDb(), 'users', uid, 'notifications', id), {
    dismissedAt: serverTimestamp(),
  });
}

/**
 * Uploads one photo for a listing and returns it as a gallery entry. It is
 * not on the listing until updateListing accepts it.
 *
 * The path carries the owner's uid, which is what the storage rules check;
 * the name is random so a replaced photo never reuses an address a browser
 * may have cached.
 */
export async function uploadListingPhoto(
  uid: string,
  venueId: string,
  localUri: string,
): Promise<VenueImage> {
  let blob: Blob;
  try {
    const compressed = await compressPhoto(localUri);
    blob = await (await fetch(compressed)).blob();
  } catch {
    throw new Error('That file couldn’t be read as a photo. Try a JPEG or PNG.');
  }
  if (blob.size >= 5 * 1024 * 1024) {
    throw new Error('That photo is too large. Try one under 5 MB.');
  }

  const name = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
  const path = `listings/${uid}/${venueId}/${name}.jpg`;
  const storageRef = ref(getStorageInstance(), path);
  try {
    await uploadBytes(storageRef, blob, { contentType: 'image/jpeg' });
    return { kind: 'upload', path, url: await getDownloadURL(storageRef) };
  } catch (error) {
    const code = error && typeof error === 'object' && 'code' in error ? String(error.code) : '';
    if (code === 'storage/unauthorized') {
      throw new Error('You don’t have permission to add photos to this listing.');
    }
    if (code === 'storage/retry-limit-exceeded' || code === 'storage/unknown') {
      throw new Error('The upload didn’t finish. Check your connection and try again.');
    }
    throw new Error('The photo couldn’t be uploaded. Try again.');
  }
}

// ——— The Dibs team ——————————————————————————————————————————

export type Invitation = {
  id: string;
  venueId: string;
  venueName: string;
  email: string;
  token: string;
  status: 'pending' | 'redeemed' | 'revoked';
  createdAt: Date | null;
  expiresAt: Date | null;
  redeemedAt: Date | null;
  revokedAt: Date | null;
  supersededBy: string | null;
};

function toDate(value: unknown): Date | null {
  return value &&
    typeof value === 'object' &&
    'toDate' in value &&
    typeof value.toDate === 'function'
    ? value.toDate()
    : null;
}

/** Every invitation, newest first. The rules allow this to the team only. */
export function watchInvitations(
  onChange: (invitations: Invitation[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'invitations'), orderBy('createdAt', 'desc')),
    (snapshot) =>
      onChange(
        snapshot.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            venueId: String(data.venueId ?? ''),
            venueName: String(data.seed?.name ?? data.venueId ?? ''),
            email: String(data.email ?? ''),
            token: String(data.token ?? ''),
            status: data.status,
            createdAt: toDate(data.createdAt),
            expiresAt: toDate(data.expiresAt),
            redeemedAt: toDate(data.redeemedAt),
            revokedAt: toDate(data.revokedAt),
            supersededBy: typeof data.supersededBy === 'string' ? data.supersededBy : null,
          };
        }),
      ),
    onError,
  );
}
