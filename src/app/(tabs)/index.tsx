/**
 * The home screen on the Artful build.
 *
 * Deliberately a one-line re-export rather than the page itself. This
 * file is the only route `main` and `artists` both claim, so switching
 * between the two products stays a three-line conflict instead of a
 * screen-sized one. The page lives in components/artful-home.tsx, which
 * `main` does not have at all.
 */
export { default } from '@/components/artful-home';
