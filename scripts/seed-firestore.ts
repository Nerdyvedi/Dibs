/**
 * Writes the placeholder Philadelphia listings into the `spaces` collection.
 *
 *   SEED_EMAIL=you@example.com SEED_PASSWORD=... npm run seed
 *
 * Run through `npm run seed`, which loads .env.local and enables Node's
 * TypeScript stripping. Uses the client SDK (not firebase-admin) so no service
 * account key is needed — which means the rules apply, and the account you
 * sign in with must be listed in `isAdmin()` in firestore.rules.
 *
 * Safe to re-run: documents are keyed by the space's slug id, so a second run
 * overwrites rather than duplicating.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { doc, getFirestore, serverTimestamp, writeBatch } from 'firebase/firestore';

import { SPACES } from '../src/data/mock.ts';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function requireEnv(name: string, value: string | undefined): string {
  if (!value) {
    throw new Error(`Missing ${name}. See docs/firebase-setup.md.`);
  }
  return value;
}

async function main() {
  requireEnv('EXPO_PUBLIC_FIREBASE_PROJECT_ID', config.projectId);
  const email = requireEnv('SEED_EMAIL', process.env.SEED_EMAIL);
  const password = requireEnv('SEED_PASSWORD', process.env.SEED_PASSWORD);

  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = getFirestore(app);

  const credential = await signInWithEmailAndPassword(auth, email, password);
  console.log(`Signed in as ${credential.user.email} (${credential.user.uid})`);

  const batch = writeBatch(db);

  for (const space of SPACES) {
    const { id, owner, address, ...fields } = space;
    batch.set(doc(db, 'spaces', id), {
      ...fields,
      // Seeded listings belong to the seeding account until real owners claim
      // them. Without this the rules reject the write, and nobody could edit
      // the listing afterwards.
      ownerId: credential.user.uid,
      owner,
      updatedAt: serverTimestamp(),
    });

    // Street addresses go to the private subcollection, never onto the
    // listing itself.
    batch.set(doc(db, 'spaces', id, 'private', 'address'), address);
  }

  await batch.commit();
  console.log(`Wrote ${SPACES.length} spaces to ${config.projectId}.`);
  process.exit(0);
}

main().catch((error: unknown) => {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';

  if (code === 'permission-denied') {
    console.error(
      'Firestore rejected the write. Add your uid to isAdmin() in firestore.rules ' +
        'and publish the rules, then run this again.',
    );
  } else {
    console.error(error);
  }
  process.exit(1);
});
