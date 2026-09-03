import { browserLocalPersistence, type Persistence } from 'firebase/auth';

/**
 * Web persistence. localStorage-backed, so a session survives a refresh and a
 * closed tab — the browser equivalent of what AsyncStorage does on native.
 */
export const persistence: Persistence = browserLocalPersistence;
