/**
 * Connection diagnostic. Prints the project the SDK resolved, signs in, then
 * tries one read and one write, reporting the exact error for each.
 *
 *   SEED_EMAIL=... SEED_PASSWORD=... npm run diagnose
 *
 * Delete once the connection is healthy.
 */

import { initializeApp } from 'firebase/app';
import { getAuth, signInWithEmailAndPassword } from 'firebase/auth';
import { collection, doc, getDocs, getFirestore, setDoc } from 'firebase/firestore';

const config = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

function describe(error: unknown): string {
  if (typeof error === 'object' && error !== null) {
    const code = 'code' in error ? String(error.code) : '?';
    const message = 'message' in error ? String(error.message) : String(error);
    return `${code} — ${message}`;
  }
  return String(error);
}

async function main() {
  console.log('--- config the SDK is using ---');
  console.log('projectId     :', config.projectId ?? '(missing)');
  console.log('authDomain    :', config.authDomain ?? '(missing)');
  console.log('storageBucket :', config.storageBucket ?? '(missing)');
  console.log('apiKey set    :', Boolean(config.apiKey));

  // The special default database is addressed as "(default)". A database
  // literally named "default" is a different database, and asking for the
  // wrong one returns NOT_FOUND.
  // Same variable the app reads, so this reports what the app would do.
  // FIRESTORE_DB_ID stays available to override it for a one-off comparison.
  const databaseId = process.env.FIRESTORE_DB_ID ?? process.env.EXPO_PUBLIC_FIREBASE_DB_ID;
  console.log('databaseId    :', databaseId ?? '(default) — EXPO_PUBLIC_FIREBASE_DB_ID is unset');

  const app = initializeApp(config);
  const auth = getAuth(app);
  const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

  console.log('\n--- auth ---');
  const credential = await signInWithEmailAndPassword(
    auth,
    process.env.SEED_EMAIL ?? '',
    process.env.SEED_PASSWORD ?? '',
  );
  console.log('signed in as  :', credential.user.email, credential.user.uid);

  console.log('\n--- read: spaces collection ---');
  try {
    const snapshot = await getDocs(collection(db, 'spaces'));
    console.log(`read OK — ${snapshot.size} document(s)`);
  } catch (error) {
    console.log('read FAILED —', describe(error));
  }

  console.log('\n--- write: users/{uid} (allowed by the rules) ---');
  try {
    await setDoc(doc(db, 'users', credential.user.uid), { diagnosticAt: Date.now() });
    console.log('write OK');
  } catch (error) {
    console.log('write FAILED —', describe(error));
  }

  process.exit(0);
}

main().catch((error: unknown) => {
  console.error('fatal —', describe(error));
  process.exit(1);
});
