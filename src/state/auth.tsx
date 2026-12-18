import {
  GoogleAuthProvider,
  isSignInWithEmailLink,
  onAuthStateChanged,
  reauthenticateWithPopup,
  sendSignInLinkToEmail,
  signInWithEmailLink,
  signInWithPopup,
  signOut as firebaseSignOut,
  type User,
} from 'firebase/auth';
import { httpsCallable } from 'firebase/functions';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Platform } from 'react-native';

import {
  getAuthInstance,
  getFunctionsInstance,
  isFirebaseConfigured,
  usesAuthEmulator,
} from '@/lib/firebase';
import { clearPendingSignIn, writePendingSignIn } from '@/lib/pending-sign-in';
import { buildContinueUrl, type SignInIntent } from '@/lib/sign-in-link';
import { createUserProfile } from '@/lib/users';

/**
 * How recently someone must have signed in to delete their account. The
 * deleteAccount function enforces the same window on the server.
 */
export const RECENT_SIGN_IN_MS = 5 * 60 * 1000;

type AuthValue = {
  user: User | null;
  /** True until the persisted session has been restored. */
  initializing: boolean;
  /**
   * Resolves with the signed-in account, so a caller mid-flow can carry on
   * without waiting for context to re-render.
   */
  signInWithGoogle: () => Promise<User>;
  /** Emails a one-time sign-in link that resumes `intent` when opened. */
  sendSignInLink: (email: string, intent: SignInIntent) => Promise<void>;
  /** True when `href` is a sign-in link we can complete. */
  isSignInLink: (href: string) => boolean;
  completeSignInLink: (href: string, email: string) => Promise<User>;
  /** True when the account signed in recently enough for sensitive actions. */
  hasRecentSignIn: () => Promise<boolean>;
  /** Google accounts confirm in a popup; email accounts need a fresh link. */
  reauthenticateWithGoogle: () => Promise<void>;
  /** Deletes the account and everything private to it. */
  deleteAccount: () => Promise<void>;
  signOut: () => Promise<void>;
};

const AuthContext = createContext<AuthValue | null>(null);

function codeOf(error: unknown): string {
  return typeof error === 'object' && error && 'code' in error ? String(error.code) : '';
}

/** Firebase error codes are not presentable; these are. */
function toMessage(error: unknown): string {
  switch (codeOf(error)) {
    case 'auth/popup-closed-by-user':
    case 'auth/cancelled-popup-request':
    case 'auth/user-cancelled':
      return 'Sign-in was cancelled.';
    case 'auth/popup-blocked':
      return 'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.';
    case 'auth/account-exists-with-different-credential':
      return 'There’s already an account with that email from an earlier sign-in method.';
    case 'auth/operation-not-allowed':
      return 'This sign-in method isn’t enabled yet.';
    case 'auth/unauthorized-domain':
    case 'auth/unauthorized-continue-uri':
    case 'functions/permission-denied':
      return 'This site isn’t authorised for sign-in yet.';
    case 'auth/network-request-failed':
    case 'functions/unavailable':
      return 'Couldn’t connect. Check your connection and try again.';
    case 'auth/invalid-email':
    case 'functions/invalid-argument':
      return 'Enter a valid email address.';
    case 'auth/quota-exceeded':
    case 'auth/too-many-requests':
    case 'functions/resource-exhausted':
      return 'Too many attempts. Wait a few minutes and try again.';
    case 'auth/invalid-action-code':
      return 'This sign-in link has expired or has already been used.';
    case 'auth/expired-action-code':
      return 'This sign-in link has expired.';
    case 'auth/user-mismatch':
      return 'That’s a different account from the one you’re signed in with.';
    case 'auth/requires-recent-login':
    case 'functions/failed-precondition':
      return 'For your security, sign in again before deleting your account.';
    case 'auth/user-disabled':
      return 'This account has been disabled.';
    default:
      return 'Something went wrong. Try again.';
  }
}

/** True for a popup the person closed — not an error worth showing. */
export function isCancelledSignIn(error: unknown): boolean {
  return error instanceof Error && error.message === 'Sign-in was cancelled.';
}

function requireWeb(): void {
  if (Platform.OS !== 'web') {
    throw new Error('Signing in needs a browser for now. Open godibz.com to sign in.');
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
       * Google uses a browser popup, which means web only — on a device this
       * needs a development build and a native Google module. Browsing does
       * not require an account, so the phone still works for everything public.
       */
      async signInWithGoogle(): Promise<User> {
        requireWeb();
        try {
          const credential = await signInWithPopup(getAuthInstance(), new GoogleAuthProvider());

          // Google gives us a name and a portrait, so a profile arrives
          // complete rather than as a letter on a circle. merge: true means
          // this never overwrites edits made later.
          // Best effort: the person is signed in either way, and a failed
          // profile write must not undo that or swallow what they were doing.
          await createUserProfile(credential.user.uid, {
            name: credential.user.displayName?.trim() || 'Someone',
            ...(credential.user.photoURL ? { photoUrl: credential.user.photoURL } : {}),
          }).catch(() => undefined);

          return credential.user;
        } catch (error) {
          throw new Error(toMessage(error));
        }
      },

      /**
       * Passwordless email: a one-time link that lands on /auth/finish.
       * Nothing beyond the address is asked for, and no profile document is
       * written for these accounts — the email stays in Auth, where only its
       * owner can see it.
       *
       * The sendSignInEmail function generates the link with the Admin SDK
       * and sends our own branded email (see functions/index.js). Against the
       * local Auth emulator there is no function to call, so Firebase sends
       * it and the emulator prints the link instead.
       */
      async sendSignInLink(email: string, intent: SignInIntent): Promise<void> {
        requireWeb();
        const address = email.trim();
        const continueUrl = buildContinueUrl(window.location.origin, intent);
        try {
          if (usesAuthEmulator) {
            await sendSignInLinkToEmail(getAuthInstance(), address, {
              url: continueUrl,
              handleCodeInApp: true,
            });
          } else {
            await httpsCallable(getFunctionsInstance(), 'sendSignInEmail')({
              email: address,
              continueUrl,
            });
          }
        } catch (error) {
          throw new Error(toMessage(error));
        }
        writePendingSignIn({ ...intent, email: address, sentAt: Date.now() });
      },

      isSignInLink(href: string): boolean {
        if (!isFirebaseConfigured || Platform.OS !== 'web') return false;
        return isSignInWithEmailLink(getAuthInstance(), href);
      },

      async completeSignInLink(href: string, email: string): Promise<User> {
        requireWeb();
        try {
          const credential = await signInWithEmailLink(getAuthInstance(), email.trim(), href);
          clearPendingSignIn();
          return credential.user;
        } catch (error) {
          throw new Error(toMessage(error));
        }
      },

      async hasRecentSignIn(): Promise<boolean> {
        const current = getAuthInstance().currentUser;
        if (!current) return false;
        const { authTime } = await current.getIdTokenResult();
        return Date.now() - Date.parse(authTime) < RECENT_SIGN_IN_MS;
      },

      async reauthenticateWithGoogle(): Promise<void> {
        requireWeb();
        const current = getAuthInstance().currentUser;
        if (!current) throw new Error('You’re signed out. Sign in and try again.');
        try {
          await reauthenticateWithPopup(current, new GoogleAuthProvider());
          // The callable reads auth_time from the ID token; make sure the one
          // it receives is the fresh one.
          await current.getIdToken(true);
        } catch (error) {
          throw new Error(toMessage(error));
        }
      },

      /**
       * Done on the server, with the Admin SDK: the profile, its favourites,
       * any uploaded photos and the sign-in account itself. Clients cannot
       * delete a user document, by rule.
       */
      async deleteAccount(): Promise<void> {
        try {
          await httpsCallable(getFunctionsInstance(), 'deleteAccount')();
        } catch (error) {
          throw new Error(toMessage(error));
        }
        clearPendingSignIn();
        // The account is gone; drop the local session that pointed at it.
        await firebaseSignOut(getAuthInstance()).catch(() => undefined);
      },

      async signOut() {
        clearPendingSignIn();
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
