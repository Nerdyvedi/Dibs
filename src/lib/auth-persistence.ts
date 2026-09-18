import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getReactNativePersistence,
  type Persistence,
  type PopupRedirectResolver,
} from 'firebase/auth';

/**
 * Native persistence. Metro resolves @firebase/auth to its "react-native"
 * build here, which is the only build that exports getReactNativePersistence.
 *
 * The web counterpart lives in auth-persistence.web.ts — importing this symbol
 * on web resolves to the browser build, where it is undefined and calling it
 * throws.
 */
export const persistence: Persistence = getReactNativePersistence(AsyncStorage);

/**
 * No popup on a phone. Sign-in is web-only until there is a development build
 * with a native Google module, so there is nothing to resolve here.
 */
export const popupResolver: PopupRedirectResolver | undefined = undefined;
