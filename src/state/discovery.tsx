import type { User } from 'firebase/auth';
import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import { StyleSheet, View } from 'react-native';

import { SignInDialog } from '@/components/discovery/sign-in-dialog';
import { Toast } from '@/components/discovery/toast';
import { setFavourite } from '@/lib/favourites';
import { useAuth } from '@/state/auth';
import { useFavourites } from '@/state/favourites';

/**
 * State the discovery screens share with the header around them:
 *
 * - a contextual sign-in dialog that resumes exactly one intended action;
 * - a discreet toast for favourite saves and failures;
 * - an "explore reset" signal, so the wordmark and Explore link can clear a
 *   search that lives in the Explore screen.
 */

type SignInRequest = {
  title: string;
  /**
   * Run once, after a sign-in in this window succeeds. Never run on cancel or
   * failure.
   */
  then?: (user: User) => void;
  /**
   * The same intent, in a form an emailed link can carry: a venue to save.
   * The link may be opened in another tab or on another device, where `then`
   * does not exist; /auth/finish completes it there.
   */
  save?: string;
};

type DiscoveryValue = {
  requestSignIn: (request: SignInRequest) => void;
  notify: (message: string) => void;
  /** Bumped whenever someone asks to return to the default Explore view. */
  exploreResetToken: number;
  resetExplore: () => void;
};

const DiscoveryContext = createContext<DiscoveryValue | null>(null);

export function DiscoveryProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const [request, setRequest] = useState<SignInRequest | null>(null);
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const [exploreResetToken, setExploreResetToken] = useState(0);

  // Any change of account closes the prompt: a sign-in (here, or by a link
  // opened in another tab) answers it, and a sign-out must not bring back a
  // prompt left over from before. Adjusted during render rather than in an
  // effect, so the stale dialog never paints.
  const [seenUser, setSeenUser] = useState(user);
  if (seenUser !== user) {
    setSeenUser(user);
    setRequest(null);
  }

  const notify = useCallback((message: string) => {
    setToast({ id: Date.now(), message });
  }, []);

  const value = useMemo<DiscoveryValue>(
    () => ({
      requestSignIn: setRequest,
      notify,
      exploreResetToken,
      resetExplore: () => setExploreResetToken((token) => token + 1),
    }),
    [notify, exploreResetToken],
  );

  return (
    <DiscoveryContext.Provider value={value}>
      <View style={styles.root}>
        {children}
        <Toast key={toast?.id} message={toast?.message ?? null} />
      </View>
      {/* Mounted only while asked for, so it opens above whatever dialog
          asked (a venue's detail): web modals stack in mount order. */}
      {request && !user ? (
        <SignInDialog
          title={request.title}
          save={request.save}
          onCancel={() => setRequest(null)}
          onSignedIn={(signedIn) => {
            // `request` is the one this dialog was opened for, captured when
            // the sign-in began; the state may already have been cleared by
            // the session landing.
            request.then?.(signedIn);
            setRequest(null);
          }}
        />
      ) : null}
    </DiscoveryContext.Provider>
  );
}

function useDiscovery(): DiscoveryValue {
  const value = useContext(DiscoveryContext);
  if (!value) {
    throw new Error('Discovery hooks must be used inside a DiscoveryProvider');
  }
  return value;
}

export function useSignInPrompt() {
  return useDiscovery().requestSignIn;
}

export function useNotify() {
  return useDiscovery().notify;
}

export function useExploreReset() {
  const { exploreResetToken, resetExplore } = useDiscovery();
  return { exploreResetToken, resetExplore };
}

/**
 * What a heart does. Signed in, it toggles at once with discreet feedback.
 * Signed out, it asks to sign in and, only if that succeeds, completes that
 * one save — a save, not a toggle, so an already-saved venue stays saved.
 */
export function useFavouriteAction() {
  const { user } = useAuth();
  const { toggleFavourite } = useFavourites();
  const { requestSignIn, notify } = useDiscovery();

  return useCallback(
    (spaceId: string) => {
      if (user) {
        toggleFavourite(spaceId, {
          onDone: (saved) => notify(saved ? 'Added to favourites' : 'Removed from favourites'),
          onError: (saved) =>
            notify(saved ? 'Couldn’t save. Try again.' : 'Couldn’t remove. Try again.'),
        });
        return;
      }
      requestSignIn({
        title: 'Sign in to add to favourites',
        save: spaceId,
        then: (signedIn) => {
          setFavourite(signedIn.uid, spaceId, true)
            .then(() => notify('Added to favourites'))
            .catch(() => notify('Couldn’t save. Try again.'));
        },
      });
    },
    [user, toggleFavourite, requestSignIn, notify],
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
