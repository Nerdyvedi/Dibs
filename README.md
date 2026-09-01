# Common Grounds

Find event spaces and services.

Common Grounds connects grassroots event organizers — content creators, book
clubs, plant swaps — with small businesses that have space sitting idle:
cafés, galleries, studios, backyards. Incumbents like Peerspace and Giggster
are built around commercial bookings and miss this segment entirely.

The goal is to take an organizer's sourcing timeline from roughly three months
down to under a week, and to give small business owners a new marketing and
revenue channel in the process.

## Stack

- **Expo SDK 57** / React Native 0.86 / React 19
- **expo-router** for file-based routing (typed routes enabled)
- **TypeScript**, `StyleSheet` with a shared token file — no CSS framework
- **Firebase** JS SDK — email/password auth wired up, Firestore rules and seed
  ready (see [docs/firebase-setup.md](docs/firebase-setup.md))

## Running it

```bash
npm install
npx expo start
```

Then scan the QR code with the Camera app on an iPhone running
[Expo Go](https://expo.dev/go). No native modules are used, so Expo Go is
enough — a development build is not required.

If your phone and computer are on different networks (or the QR code times
out), start with a tunnel instead:

```bash
npx expo start --tunnel
```

## Project structure

```
src/
  app/              expo-router routes
    (tabs)/         Spaces, Messages, Profile
    space/[id]      space detail
    thread/[id]     one conversation
  components/       feature components
    ui/             design system primitives
  constants/theme   design tokens
  data/             placeholder content (replaced by Firestore)
  state/            app state providers
  types.ts          domain model
```

## Design system

Everything visual comes from `src/constants/theme.ts`: a cream canvas, mustard
brand, coral call to action, pastel tints keyed to space category and fee
model, and a 2px outline with a hard offset shadow on every raised surface.
Components should read tokens from there rather than hard-coding values.

Type is Fraunces for display and Inter for UI, loaded at runtime in the root
layout.

## Status

Sign-up and sign-in are real. The screens behind them still render placeholder
content from `src/data/mock.ts`.

To connect it to your own Firebase project, follow
[docs/firebase-setup.md](docs/firebase-setup.md). The collection shapes are in
[docs/data-model.md](docs/data-model.md).

Next up:

1. Read spaces from Firestore instead of the mock array
2. Favourites and city/category filters against real queries
3. Sending space requests and messages
4. Owner-side listing management
