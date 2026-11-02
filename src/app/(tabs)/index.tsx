/**
 * The home screen on the artists build.
 *
 * Deliberately a one-line re-export rather than the page itself. This
 * file is the only route `main` and `artists` both claim, so keeping it
 * trivial means switching between the two products is a three-line
 * conflict instead of a screen-sized one. The page lives in
 * components/artists-home.tsx, which `main` does not have at all.
 */
export { default } from '@/components/artists-home';
