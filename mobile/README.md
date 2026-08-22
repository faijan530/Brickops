# BrickOps Mobile — AND-00 Foundation

This directory is the isolated React Native Android client for BrickOps. It is based on Expo SDK 57 / React Native 0.86 and is intentionally separate from the existing `frontend/` and `backend/` projects.

## Current scope

AND-00 only:

- React Native + strict TypeScript application shell
- five-tab mobile navigation: Home / Operations / Accounts / People / More
- TanStack Query provider and lightweight Zustand app state
- normalized API error/retry foundation
- secure session token storage with Android Keystore-backed SecureStore
- SQLCipher-enabled SQLite foundation with versioned schema, draft store, and sync outbox tables
- network/connectivity hook and global sync summary model
- canonical language identifiers ready for AND-12 (`en-IN`, `hi-IN`, `hi-Latn-IN`, `mr-IN`)
- shared design tokens and accessible 48dp+ interaction baseline
- telemetry interface with no sensitive payload logging by default
- production Android target SDK 36 and cleartext traffic disabled

Business modules are intentionally placeholders until their owning AND module is implemented.

## Setup

Requires Node 22.13+ and Android development tooling.

```bash
cd mobile
npm install
cp .env.example .env
# set EXPO_PUBLIC_API_BASE_URL to a valid HTTPS BrickOps API endpoint
npx expo prebuild --platform android
npm run android
```

SQLCipher requires a development/release build; do not use Expo Go to validate the encrypted database.

## Verification

```bash
npm run typecheck
npm run lint
npm run test:core
```

The `test:core` suite intentionally covers pure foundation policies that can run without a device. Native SecureStore/SQLCipher/Android behavior must also be verified in a development/release build during local Android verification.

## Scope boundary

Do not modify Web or backend business behavior from this mobile feature branch. If a mobile workflow later requires a missing backend idempotency/concurrency contract, implement that as a separately reviewed backend change.
