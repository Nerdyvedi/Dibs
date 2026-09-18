import {
  browserLocalPersistence,
  browserPopupRedirectResolver,
  type Persistence,
  type PopupRedirectResolver,
} from 'firebase/auth';

/**
 * Web persistence. localStorage-backed, so a session survives a refresh and a
 * closed tab — the browser equivalent of what AsyncStorage does on native.
 */
export const persistence: Persistence = browserLocalPersistence;

/**
 * The machinery that opens the Google window and listens for its answer.
 *
 * getAuth would install this for us, but we use initializeAuth to control
 * persistence, and initializeAuth supplies only the dependencies it is handed.
 * Without it signInWithPopup fails with auth/argument-error, which reads like a
 * bad call rather than a missing dependency.
 */
export const popupResolver: PopupRedirectResolver | undefined = browserPopupRedirectResolver;
