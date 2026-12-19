import { getApp, getApps, initializeApp, type FirebaseOptions } from 'firebase/app';
import { connectAuthEmulator, initializeAuth, type Auth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore, type Firestore } from 'firebase/firestore';
import { connectFunctionsEmulator, getFunctions, type Functions } from 'firebase/functions';
import { connectStorageEmulator, getStorage, type FirebaseStorage } from 'firebase/storage';

import { persistence, popupResolver } from './auth-persistence';

/**
 * Firebase config comes from EXPO_PUBLIC_* environment variables, which Expo
 * inlines into the bundle at build time. These values are not secrets — they
 * identify the project, and access is controlled by security rules — but they
 * differ per environment, so they do not belong in source control.
 *
 * Copy .env.example to .env.local and fill it in from the Firebase console.
 */
/**
 * Development only: the whole backend on this machine — Auth, Firestore,
 * Functions and Storage emulators, as `npm run emulators` starts them. Set
 * by `npm run web:emulated`; ignored in production builds.
 *
 * The emulators run as the `demo-dibs` project, which can never reach a real
 * one. Expo lets .env.local override variables set on the command line, so
 * the project id is pinned here rather than in the npm script.
 */
const allEmulators = __DEV__ && process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === '1';
const EMULATOR_HOST = '127.0.0.1';
const EMULATOR_PROJECT_ID = 'demo-dibs';

const firebaseConfig: FirebaseOptions = {
  apiKey: process.env.EXPO_PUBLIC_FIREBASE_API_KEY,
  authDomain: process.env.EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN,
  projectId: allEmulators ? EMULATOR_PROJECT_ID : process.env.EXPO_PUBLIC_FIREBASE_PROJECT_ID,
  storageBucket: process.env.EXPO_PUBLIC_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: process.env.EXPO_PUBLIC_FIREBASE_MESSAGING_SENDER_ID,
  appId: process.env.EXPO_PUBLIC_FIREBASE_APP_ID,
};

/**
 * Firestore's special default database is addressed as "(default)", which is
 * what the SDK assumes. A database created with an explicit id — including one
 * literally named "default" — is a different database, and asking for the
 * wrong one fails with NOT_FOUND rather than anything descriptive. Set this
 * when your project's database has a name.
 */
const databaseId = process.env.EXPO_PUBLIC_FIREBASE_DB_ID;

const REQUIRED_KEYS = ['apiKey', 'authDomain', 'projectId', 'appId'] as const;

/** True when the app has enough config to talk to Firebase. */
export const isFirebaseConfigured = REQUIRED_KEYS.every((key) => Boolean(firebaseConfig[key]));

function assertConfigured(): void {
  if (isFirebaseConfigured) return;

  const missing = REQUIRED_KEYS.filter((key) => !firebaseConfig[key])
    .map((key) => `EXPO_PUBLIC_FIREBASE_${key.replace(/[A-Z]/g, (c) => `_${c}`).toUpperCase()}`)
    .join(', ');

  throw new Error(
    `Firebase is not configured. Missing: ${missing}. ` +
      'Copy .env.example to .env.local, fill it in from the Firebase console, ' +
      'then restart the dev server so Expo picks up the new values.',
  );
}

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);

/**
 * `initializeAuth` with explicit persistence keeps people signed in across
 * restarts. `getAuth` would default to in-memory persistence on React Native,
 * silently signing everyone out whenever the app is closed.
 *
 * The cost of not using `getAuth` is that we owe Auth every dependency it
 * would otherwise infer, including the popup resolver Google sign-in needs.
 * Both are platform-specific — see auth-persistence.ts and its .web.ts
 * counterpart.
 */
let authInstance: Auth | undefined;
let firestoreInstance: Firestore | undefined;

/**
 * Development only: point Auth at the local emulator (`firebase emulators:start
 * --only auth`), so sign-in links can be tried without sending real email.
 * Set EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR=http://127.0.0.1:9099 in .env.local.
 * Ignored in production builds.
 */
const authEmulator = __DEV__
  ? (process.env.EXPO_PUBLIC_FIREBASE_AUTH_EMULATOR ??
    (process.env.EXPO_PUBLIC_FIREBASE_EMULATORS === '1' ? 'http://127.0.0.1:9099' : undefined))
  : undefined;

/** True when Auth talks to the local emulator rather than the live project. */
export const usesAuthEmulator = Boolean(authEmulator);

export function getAuthInstance(): Auth {
  assertConfigured();
  if (!authInstance) {
    authInstance = initializeAuth(app, { persistence, popupRedirectResolver: popupResolver });
    if (authEmulator) connectAuthEmulator(authInstance, authEmulator, { disableWarnings: true });
  }
  return authInstance;
}

let functionsInstance: Functions | undefined;

/** Callable functions live beside the API proxy, in us-central1. */
export function getFunctionsInstance(): Functions {
  assertConfigured();
  if (!functionsInstance) {
    functionsInstance = getFunctions(app, 'us-central1');
    if (allEmulators) connectFunctionsEmulator(functionsInstance, EMULATOR_HOST, 5001);
  }
  return functionsInstance;
}

let storageInstance: FirebaseStorage | undefined;

export function getStorageInstance(): FirebaseStorage {
  assertConfigured();
  if (!storageInstance) {
    storageInstance = getStorage(app);
    if (allEmulators) connectStorageEmulator(storageInstance, EMULATOR_HOST, 9199);
  }
  return storageInstance;
}

export function getDb(): Firestore {
  assertConfigured();
  if (!firestoreInstance) {
    firestoreInstance = databaseId ? getFirestore(app, databaseId) : getFirestore(app);
    if (allEmulators) connectFirestoreEmulator(firestoreInstance, EMULATOR_HOST, 8080);
  }
  return firestoreInstance;
}

/**
 * What the bundle actually resolved at build time. Surfaced in the UI when a
 * connection fails, because EXPO_PUBLIC_* values are inlined during the build
 * and a stale bundle is indistinguishable from a bad config otherwise.
 */
export function firebaseTarget(): string {
  return `${firebaseConfig.projectId ?? 'no project'} / ${databaseId ?? '(default)'}`;
}

export { app };
