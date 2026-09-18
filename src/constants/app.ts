/**
 * Where the app lives on the public internet.
 *
 * Hardcoded rather than read from the current origin, because the only use so
 * far is a link someone sends to another person — and nobody wants to be sent
 * localhost:3000.
 */
export const SITE_URL = 'https://thespacefix.com';

/** The page a referred venue should land on: the pitch, not the search. */
export const LIST_YOUR_SPACE_URL = `${SITE_URL}/list-your-space`;
