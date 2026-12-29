# Kotoba — agent notes

- Expo SDK 58, RN 0.88, React 19.3, TypeScript strict, Expo Router.
- Verify with: `npx tsc --noEmit`, `npx vitest run`, `npx jest`, `npx expo export --platform ios`.
- DB access only via `src/database/repositories/*` and the `Database` interface
  (`src/database/types.ts`). Never query expo-sqlite directly from UI/features.
- Migrations live in `src/database/migrations/index.ts` (PRAGMA user_version).
- Timestamps: Unix ms everywhere. Ratings: Again=0 Hard=1 Good=2 Easy=3.
- SM-2 logic is pure in `src/domain/spaced-repetition/sm2.ts` — keep it free of RN/expo imports.
- Audio files: persistent dir `Paths.document/audio/`; DB stores relative paths only.
- Backup format version is in `src/domain/services/backup-schema.ts` — bump
  `BACKUP_FORMAT_VERSION` and keep `backupDataSchema` backward compatible.
- Path aliases: `@/` → project root (e.g. `@/src/...`).
- RNTL v14: `render`/`fireEvent` are async — `await` them in tests.
- Do not add backend/auth/analytics. App must stay fully offline.
