/**
 * Side-effect CSS imports, which Expo supports on web and Metro turns into a
 * stylesheet rather than code.
 *
 * `expo/types` already declares this, reached through the generated
 * `expo-env.d.ts` — but that file is gitignored on Expo's own instruction, so
 * it exists on a machine that has run the dev server and not on a fresh
 * checkout. Typechecking passed locally and failed in CI with TS2882 for
 * exactly that reason. Declaring it here, in a file that is committed, is what
 * makes the two agree.
 */
declare module '*.css';
