import {
  arrayRemove,
  arrayUnion,
  doc,
  getDoc,
  onSnapshot,
  serverTimestamp,
  setDoc,
} from 'firebase/firestore';

import { getDb } from '@/lib/firebase';
import type { UserProfile, UserRole } from '@/types';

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
      const data = snapshot.data();
      const createdAt = data.createdAt;
      onChange({
        uid,
        name: data.name ?? '',
        bio: data.bio ?? '',
        photoUrl: data.photoUrl,
        instagram: data.instagram ?? '',
        eventPhotos: data.eventPhotos ?? [],
        role: (data.role ?? 'organizer') as UserRole,
        city: data.city ?? '',
        joinedAt:
          createdAt && typeof createdAt === 'object' && 'toDate' in createdAt
            ? createdAt.toDate()
            : null,
      });
    },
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
  const ref = doc(getDb(), 'users', uid);
  const existing = await getDoc(ref);
  await setDoc(
    ref,
    {
      ...fields,
      // Only a new profile gets a role here: a host signing in again with
      // Google stays a host.
      ...(existing.exists() && existing.data().role
        ? {}
        : { role: 'organizer' satisfies UserRole }),
      ...(existing.exists() ? {} : { createdAt: serverTimestamp() }),
    },
    // This runs on every Google sign-in, not only the first, so it must not
    // overwrite a name or photo the person has since changed themselves.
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

/** Edits from the profile screen. */
export async function updateUserProfile(
  uid: string,
  changes: { name?: string; bio?: string; instagram?: string; photoUrl?: string },
): Promise<void> {
  await setDoc(doc(getDb(), 'users', uid), changes, { merge: true });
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
