/**
 * Details the footer and the About / Contact pages need, kept in one place
 * so they can be filled in without touching any layout.
 *
 * Anything left null is hidden rather than shown as a dead link or a made-up
 * address. Fill these in and the footer and Contact page pick them up.
 */
export const SITE = {
  /** e.g. 'hello@godibz.com'. The Contact page shows it as a mail link. */
  contactEmail: null as string | null,
  /** Full profile URLs. Each icon appears in the footer once its URL is set. */
  instagramUrl: null as string | null,
  linkedinUrl: null as string | null,
};
