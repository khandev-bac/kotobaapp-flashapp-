# Kotoba

Offline-first Japanese vocabulary & flashcard learning app for iOS and Android.
Built with Expo (SDK 58), React Native, TypeScript, Expo Router, and SQLite.

## Features

- Flashcard study with 3D flip animation and SM-2 spaced repetition
- Vocabulary library with search, JLPT / part-of-speech filters, sorting, pagination
- Custom decks with per-deck study sessions
- Pronunciation audio: device Japanese TTS (expo-speech), imported audio files,
  and microphone recording — stored in the app's document directory
- Dashboard with streaks, daily goal progress, and weekly activity chart
- Statistics: rating distribution, word status breakdown
- Full backup export/import (ZIP with SQLite data + audio files) and
  JSON vocabulary import/export
- Light / dark / auto theme, all settings persisted in SQLite
- No account, no backend, no network required

## Architecture

```
Screen → Hook → Service → Repository → SQLite
```

- `app/` — Expo Router routes (tabs + modal screens)
- `src/components/` — reusable UI (flashcard, audio, forms, dashboard)
- `src/features/` — feature hooks (study session, vocabulary list, dashboard)
- `src/database/` — SQLite client, versioned migrations, repositories
- `src/domain/` — models, zod validation, pure SM-2 scheduling
- `src/services/` — audio orchestration, backup/restore
- `src/stores/` — zustand settings store
- `tests/` — vitest unit/integration tests (sql.js for real SQL) + jest-expo component tests

All timestamps are Unix milliseconds. All SQL is parameterized.
Audio binaries live in `Paths.document/audio/`; SQLite stores only metadata.

## Development

```bash
npm install
npm start          # Expo dev server
npm run ios        # iOS simulator
npm run android    # Android emulator
```

## Testing

```bash
npm test           # vitest: domain + repository integration tests
npm run test:jest  # jest-expo: component tests
npm run typecheck  # tsc --noEmit
```

Repository tests run against in-memory SQLite (sql.js) through the same
`Database` interface used by expo-sqlite in the app.

## Production build

```bash
eas build --platform ios --profile production
eas build --platform android --profile production
```
