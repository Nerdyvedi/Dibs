import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut as firebaseSignOut,
  updateProfile,
  type User,
} from 'firebase/auth';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import { getAuthInstance, isFirebaseConfigured } from '@/lib/firebase';
import { createUserProfile } from '@/lib/users';

type AuthValue = {
  user: User | null;
  /** True until the persisted session has been restored. */
  initializing: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (name: string, email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

/** Firebase error codes are not presentable; these are. */
function toMessage(error: unknown): string {
  const code = typeof error === 'object' && error && 'code' in error ? String(error.code) : '';

  switch (code) {
    case 'auth/invalid-email':
      return 'That email address doesn’t look right.';
    case 'auth/invalid-credential':
    case 'auth/wrong-password':
    case 'auth/user-not-found':
      return 'Email or password is incorrect.';
    case 'auth/email-already-in-use':
      return 'There’s already an account with that email.';
    case 'auth/weak-password':
      return 'Passwords need to be at least 6 characters.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Wait a moment and try again.';
    case 'auth/network-request-failed':
      return 'Couldn’t reach Firebase. Check your connection.';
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
      async signIn(email, password) {
        try {
          await signInWithEmailAndPassword(getAuthInstance(), email.trim(), password);
        } catch (error) {
          throw new Error(toMessage(error));
        }
      },
      async signUp(name, email, password) {
        try {
          const credential = await createUserWithEmailAndPassword(
            getAuthInstance(),
            email.trim(),
            password,
          );
          await updateProfile(credential.user, { displayName: name.trim() });
          // The profile document backs the role that decides where the app
          // opens; without it a new account has no server-side identity.
          await createUserProfile(credential.user.uid, name.trim(), 'Philadelphia');
          // onAuthStateChanged fires before the profile update lands, so push
          // the updated user through explicitly.
          setUser({ ...credential.user, displayName: name.trim() } as User);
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
