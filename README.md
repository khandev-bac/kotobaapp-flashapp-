# Kotoba

A minimal offline-first Japanese vocabulary flashcard app. Create cards with Japanese words and English meanings, then swipe through them Tinder-style — tap a card to flip it and reveal the meaning.

Built with Expo (React Native), TypeScript, Expo Router, expo-sqlite, Zustand, and Zod.

## Features

- **Swipe card stack** — drag left/right (or use the arrow buttons) to move through cards; under-card previews show the next cards
- **Tap to flip** — 3D flip reveals the English meaning, example sentence, notes, and audio
- **Vocabulary cards** — Japanese word, hiragana/katakana reading, romaji, English meaning, POS, JLPT level, example sentence, notes
- **Audio** — Japanese text-to-speech (expo-speech, normal/slow, voice picker), import an audio file, or record pronunciation; stored in the app document directory
- **Add / edit / delete** cards — validated form, duplicate-word protection
- **Offline-first** — all data in local SQLite, no account, no backend

## Stack

| Layer | Technology |
|---|---|
| Framework | Expo SDK 58 / React Native 0.88 |
| Navigation | Expo Router |
| Database | expo-sqlite (versioned migrations) |
| State | Zustand |
| Validation | Zod + React Hook Form |
| Gestures / animation | react-native-gesture-handler + Reanimated |
| Audio | expo-speech, expo-audio, expo-file-system |
| Testing | Vitest, Jest + React Native Testing Library |

## Architecture

Screen → Hook → Service → Repository → SQLite. The UI never queries SQLite directly.

- `app/` — routes: card stack (`index.tsx`), add (`vocabulary/add.tsx`), detail/edit (`vocabulary/[id].tsx`)
- `src/components/cards/SwipeCard.tsx` — swipeable flipping flashcard
- `src/components/vocabulary/VocabularyForm.tsx` — add/edit form
- `src/database/` — SQLite client, migrations, repositories
- `src/services/audio.service.ts` — TTS, playback, recording, file storage
- `src/domain/` — models, spaced-repetition logic, validation schemas

## Getting started

```bash
npm install
npx expo start        # scan QR with Expo Go
npm run ios           # or: npm run android
```

## Verification

```bash
npx tsc --noEmit      # typecheck
npx vitest run        # unit + repository tests (sql.js-backed SQLite)
npx jest              # component tests
npx expo export --platform ios   # production bundle check
```

See `AGENTS.md` for architecture notes and gotchas.
