import {
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import { getAuthInstance, isFirebaseConfigured } from '@/lib/firebase';
import { createUserProfile } from '@/lib/users';
import { PROFILE } from '@/data/mock';

type AuthValue = {
  user: User | null;
  /** True until the persisted session has been restored. */
  initializing: boolean;
  /**
   * Resolves with the signed-in account, so a caller mid-flow can carry on
   * without waiting for context to re-render.
   */
  signInWithGoogle: () => Promise<User>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** Firebase error codes are not presentable; these are. */
function toMessage(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';

  switch (code) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
      return 'Sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'There’s already an account with that email from an earlier sign-in method.';
    case 'auth/operation-not-allowed':
      return 'Google sign-in isn’t enabled on this project yet.';
    case 'auth/unauthorized-domain':
      return 'This domain isn’t authorised for sign-in in the Firebase console yet.';
    case 'auth/network-request-failed':
      return 'Couldn’t reach Google. Check your connection.';
    default:
      return error instanceof Error ? error.message : 'Something went wrong. Try again.';
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [initializing, setInitializing] = useState(true);

  useEffect(() => {
    // Without config there is no session to restore; don't hang on the splash.
    if (!isFirebaseConfigured) {
      setInitializing(false);
      return;
    }

    return onAuthStateChanged(getAuthInstance(), (nextUser) => {
      setUser(nextUser);
      setInitializing(false);
    });
  }, []);

  const value = useMemo<AuthValue>(
    () => ({
      user,
      initializing,
      /**
       * Google is the only way in.
       *
       * It uses a browser popup, which means web only — on a device this needs
       * a development build and a native Google module. Browsing does not
       * require an account, so the phone still works for everything public.
       *
       * The Email/Password provider stays enabled in Firebase because the seed
       * and diagnostic scripts sign in with it; it simply isn't offered here.
       */
      async signInWithGoogle(): Promise<User> {
        if (Platform.OS !== 'web') {
          throw new Error(
            'Signing in needs a browser for now. Open godibz.com to sign in.',
          );
        }

        try {
          const provider = new GoogleAuthProvider();
          const credential = await signInWithPopup(getAuthInstance(), provider);

          // Google gives us a name and a portrait, so a profile arrives
          // complete rather than as a letter on a circle. merge: true means
          // this never overwrites edits made later.
          await createUserProfile(credential.user.uid, {
            name: credential.user.displayName?.trim() || 'Someone',
            city: PROFILE.city,
            ...(credential.user.photoURL ? { photoUrl: credential.user.photoURL } : {}),
          });

          return credential.user;
        } catch (error) {
          throw new Error(toMessage(error));
        }
      },
      async signOut() {
        await firebaseSignOut(getAuthInstance());
      },
    }),
    [user, initializing],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthValue {
  const value = useContext(AuthContext);
  if (!value) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return value;
}
