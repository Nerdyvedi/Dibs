import {
  arrayRemove,
  arrayUnion,
  collection,
  doc,
  getDoc,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
  type DocumentData,
} from 'firebase/firestore';
import { deleteObject, ref } from 'firebase/storage';

import { getDb, getStorageInstance } from '@/lib/firebase';
import type { UserProfile, UserRole } from '@/types';

/** Reads a user document into a profile. Absent fields read as empty. */
export function toUserProfile(uid: string, data: DocumentData): UserProfile {
  const createdAt = data.createdAt;
  return {
    uid,
    name: data.name ?? '',
    bio: data.bio ?? '',
    photoUrl: data.photoUrl || undefined,
    instagram: data.instagram ?? '',
    eventPhotos: data.eventPhotos ?? [],
    role: (data.role ?? 'organizer') as UserRole,
    city: data.city ?? '',
    discoverable: data.discoverable === true,
    joinedAt:
      createdAt && typeof createdAt === 'object' && 'toDate' in createdAt
        ? createdAt.toDate()
        : null,
  };
}

/**
 * The user document. `role` decides which half of the product someone lands
 * in — it is a preference, not a permission. Every actual authorization comes
 * from ownership of the documents involved, so flipping this grants nothing.
 */
export function watchUserProfile(
  uid: string,
  onChange: (profile: UserProfile | null) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    doc(getDb(), 'users', uid),
    (snapshot) => {
      if (!snapshot.exists()) {
        onChange(null);
        return;
      }
      onChange(toUserProfile(uid, snapshot.data()));
    },
    (error) => onError(error),
  );
}

/**
 * Organisers who have chosen to be found by space owners, by name. The rules
 * refuse any list of profiles that does not ask for exactly this filter, so
 * nobody who has not opted in can be enumerated, by this app or any other.
 */
export function watchDiscoverableOrganisers(
  onChange: (profiles: UserProfile[]) => void,
  onError: (error: Error) => void,
): () => void {
  return onSnapshot(
    query(collection(getDb(), 'users'), where('discoverable', '==', true)),
    (snapshot) =>
      onChange(
        snapshot.docs
          .map((d) => toUserProfile(d.id, d.data()))
          // A profile with no name yet has nothing to show a space owner.
          .filter((profile) => profile.name.trim().length > 0)
          .sort((a, b) => a.name.localeCompare(b.name, 'en')),
      ),
    (error) => onError(error),
  );
}

/**
 * The role an account has once it organises too. A host becomes `both`, so
 * organising never takes hosting away; anyone else is an organiser.
 */
export function withOrganizer(current: UserRole | undefined): UserRole {
  return current === 'host' || current === 'both' ? 'both' : 'organizer';
}

/** Called after sign-up so the account has a profile from the start. */
export async function createUserProfile(
  uid: string,
  fields: { name: string; photoUrl?: string },
): Promise<void> {
  const profileRef = doc(getDb(), 'users', uid);
  const existing = await getDoc(profileRef);
  const current = existing.exists() ? existing.data() : {};
  await setDoc(
    profileRef,
    {
      // This runs on every Google sign-in, not only the first, so it must not
      // overwrite a name or photo the person has since changed themselves.
      // A removed photo is stored as an empty string for the same reason: a
      // missing field would be filled from Google again on the next sign-in.
      ...(current.name ? {} : { name: fields.name }),
      ...(fields.photoUrl && !('photoUrl' in current) ? { photoUrl: fields.photoUrl } : {}),
      // Only a new profile gets a role here: a host signing in again with
      // Google stays a host.
      ...(current.role ? {} : { role: 'organizer' satisfies UserRole }),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    { merge: true },
  );
}

/**
 * Onboards the signed-in account as an organiser, from the organiser
 * invitation. Idempotent, and it only ever adds: a profile that exists keeps
 * its name and photo, and a host keeps hosting (see withOrganizer). Email-link
 * accounts may have no profile yet; theirs starts with no name rather than
 * their email, which stays in Auth.
 */
export async function ensureOrganizerProfile(uid: string): Promise<void> {
  const ref = doc(getDb(), 'users', uid);
  const existing = await getDoc(ref);
  const current = existing.exists() ? (existing.data().role as UserRole | undefined) : undefined;
  const role = withOrganizer(current);
  if (existing.exists() && current === role) return;
  await setDoc(
    ref,
    { role, ...(existing.exists() ? {} : { createdAt: serverTimestamp() }) },
    { merge: true },
  );
}

/** Edits from the profile screen. A `photoUrl` of null removes the photo. */
export async function updateUserProfile(
  uid: string,
  changes: {
    name?: string;
    bio?: string;
    instagram?: string;
    photoUrl?: string | null;
    discoverable?: boolean;
  },
): Promise<void> {
  const { photoUrl, ...rest } = changes;
  await setDoc(
    doc(getDb(), 'users', uid),
    {
      ...rest,
      // Removed is an empty string, not a deleted field: see createUserProfile.
      ...(photoUrl === undefined ? {} : { photoUrl: photoUrl ?? '' }),
    },
    { merge: true },
  );
}

/**
 * Removes the profile photo: the field first, so the profile stops showing
 * it at once, then the stored file. A file that is already gone, or that
 * cannot be reached, leaves nothing visible behind, so that failure is quiet.
 */
export async function removeProfilePhoto(uid: string): Promise<void> {
  await updateUserProfile(uid, { photoUrl: null });
  await deleteObject(ref(getStorageInstance(), `users/${uid}/avatar.jpg`)).catch(() => undefined);
}

/**
 * Accepts whatever someone pastes — a handle, an @handle, or a full profile
 * URL — and keeps the handle. Storing a bare handle means the display and the
 * link are both derived rather than depending on what was typed.
 */
export function normalizeInstagram(input: string): string {
  return input
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/[/?].*$/, '')
    .trim();
}

export async function addEventPhoto(uid: string, url: string): Promise<void> {
  await setDoc(doc(getDb(), 'users', uid), { eventPhotos: arrayUnion(url) }, { merge: true });
}

export async function removeEventPhoto(uid: string, url: string): Promise<void> {
  await setDoc(doc(getDb(), 'users', uid), { eventPhotos: arrayRemove(url) }, { merge: true });
}

/**
 * Set when someone publishes their first listing. Existing hosts who also
 * organize keep `both`, so switching sides never downgrades them.
 */
export async function markAsHost(uid: string, currentRole: UserRole | undefined): Promise<void> {
  const role: UserRole = currentRole === 'organizer' ? 'both' : (currentRole ?? 'host');
  await setDoc(doc(getDb(), 'users', uid), { role }, { merge: true });
}
