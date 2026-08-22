# BrickOps Mobile

This directory is the isolated React Native Android client for BrickOps. It is based on Expo SDK 57 / React Native 0.86 and remains separate from the existing `frontend/` and `backend/` projects.

## Implemented modules

### AND-00 — Mobile Platform Foundation

- React Native + strict TypeScript application shell
- five-tab navigation: Home / Operations / Accounts / People / More
- TanStack Query provider and lightweight Zustand app state
- BrickOps API envelope/error normalization and single-flight token refresh
- secure session storage with Android Keystore-backed SecureStore
- SQLCipher-enabled SQLite foundation with versioned draft/outbox schema
- connectivity and sync-state primitives
- shared design tokens and accessible 48dp+ interaction baseline
- Android target SDK 36, cleartext traffic disabled, Android backup disabled

### AND-12 — Localization & Indian Language Experience

- first-launch language selection before encrypted business DB/bootstrap
- bundled offline launch packs: English, Hindi, Hinglish (`hi-Latn-IN`) and Marathi
- Android supported-locale declaration for per-app language settings
- device locale suggestion with explicit first-launch confirmation
- runtime language change from More → Language without resetting BrickOps state
- shared i18next/react-i18next foundation and English fallback
- Latin-digit Indian currency/number/date formatting helpers
- translation-key parity tests across launch packs

## Setup

Requires Node 22.13+ and Android development tooling.

```bash
cd mobile
npm install
cp .env.example .env
# set EXPO_PUBLIC_API_BASE_URL to a valid HTTPS BrickOps /api/v1 endpoint
npx expo prebuild --platform android
npm run android
```

SQLCipher requires a development/release build; do not use Expo Go to validate the encrypted database.

## Manual verification

No GitHub Actions/CI is used for the Android module. Run locally:

```bash
npm run typecheck
npm run lint
npm run test:core
```

Native SecureStore/SQLCipher/Android locale integration must also be verified in a local development/release Android build before production distribution.

## Scope boundary

Do not modify Web or backend business behavior from this mobile feature branch. If a mobile workflow later requires a missing backend idempotency/concurrency contract, implement that as a separately reviewed backend change.
