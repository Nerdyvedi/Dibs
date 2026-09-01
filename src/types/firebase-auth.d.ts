/**
 * `getReactNativePersistence` exists in the React Native build of
 * @firebase/auth (dist/rn/index.js), which is what Metro resolves via the
 * package's "react-native" export condition. TypeScript instead resolves
 * firebase/auth to the web build's declarations, which omit it.
 *
 * The function is there at runtime; only the types are missing. This adds the
 * signature back so the call site doesn't need a cast.
 *
 * The top-level import matters: without it this file would be an *ambient*
 * module declaration that replaces firebase/auth's types wholesale, rather
 * than a module augmentation that adds to them.
 *
 * Remove once Firebase ships react-native types on the `firebase/auth` entry.
 * See: https://expo.fyi/firebase-js-auth-setup
 */

import type { Persistence } from 'firebase/auth';

declare module 'firebase/auth' {
  export function getReactNativePersistence(storage: {
    getItem(key: string): Promise<string | null>;
    setItem(key: string, value: string): Promise<void>;
    removeItem(key: string): Promise<void>;
  }): Persistence;
}
