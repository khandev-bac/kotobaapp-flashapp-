import type { Database } from '@/src/database/types';

export interface Migration {
  version: number;
  name: string;
  statements: string[];
}

export const MIGRATIONS: Migration[] = [
  {
    version: 1,
    name: 'initial_schema',
    statements: [
      `CREATE TABLE IF NOT EXISTS decks (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        jlpt_level TEXT,
        color TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE TABLE IF NOT EXISTS vocabulary (
        id TEXT PRIMARY KEY,
        japanese TEXT NOT NULL,
        hiragana TEXT,
        katakana TEXT,
        romaji TEXT,
        meaning TEXT NOT NULL,
        part_of_speech TEXT,
        jlpt_level TEXT,
        example_japanese TEXT,
        example_english TEXT,
        notes TEXT,
        tags TEXT,
        created_at INTEGER NOT NULL,
        updated_at INTEGER NOT NULL,
        deleted_at INTEGER
      )`,
      `CREATE TABLE IF NOT EXISTS deck_vocabulary (
        deck_id TEXT NOT NULL,
        vocabulary_id TEXT NOT NULL,
        position INTEGER NOT NULL DEFAULT 0,
        created_at INTEGER NOT NULL,
        PRIMARY KEY (deck_id, vocabulary_id),
        FOREIGN KEY (deck_id) REFERENCES decks(id) ON DELETE CASCADE,
        FOREIGN KEY (vocabulary_id) REFERENCES vocabulary(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS audio_assets (
        id TEXT PRIMARY KEY,
        vocabulary_id TEXT NOT NULL,
        local_path TEXT NOT NULL,
        mime_type TEXT,
        duration_ms INTEGER,
        source TEXT NOT NULL,
        created_at INTEGER NOT NULL,
        FOREIGN KEY (vocabulary_id) REFERENCES vocabulary(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS review_progress (
        vocabulary_id TEXT PRIMARY KEY,
        repetitions INTEGER NOT NULL DEFAULT 0,
        easiness_factor REAL NOT NULL DEFAULT 2.5,
        interval_days INTEGER NOT NULL DEFAULT 0,
        next_review_at INTEGER NOT NULL DEFAULT 0,
        last_reviewed_at INTEGER,
        status TEXT NOT NULL DEFAULT 'new',
        FOREIGN KEY (vocabulary_id) REFERENCES vocabulary(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS review_history (
        id TEXT PRIMARY KEY,
        vocabulary_id TEXT NOT NULL,
        rating INTEGER NOT NULL,
        reviewed_at INTEGER NOT NULL,
        previous_interval INTEGER NOT NULL DEFAULT 0,
        next_interval INTEGER NOT NULL DEFAULT 0,
        FOREIGN KEY (vocabulary_id) REFERENCES vocabulary(id) ON DELETE CASCADE
      )`,
      `CREATE TABLE IF NOT EXISTS user_settings (
        key TEXT PRIMARY KEY,
        value TEXT NOT NULL,
        updated_at INTEGER NOT NULL
      )`,
      `CREATE INDEX IF NOT EXISTS idx_vocabulary_japanese ON vocabulary(japanese)`,
      `CREATE INDEX IF NOT EXISTS idx_vocabulary_jlpt ON vocabulary(jlpt_level)`,
      `CREATE INDEX IF NOT EXISTS idx_vocabulary_deleted ON vocabulary(deleted_at)`,
      `CREATE INDEX IF NOT EXISTS idx_vocabulary_created ON vocabulary(created_at)`,
      `CREATE INDEX IF NOT EXISTS idx_deck_vocab_deck ON deck_vocabulary(deck_id)`,
      `CREATE INDEX IF NOT EXISTS idx_deck_vocab_vocab ON deck_vocabulary(vocabulary_id)`,
      `CREATE INDEX IF NOT EXISTS idx_audio_vocab ON audio_assets(vocabulary_id)`,
      `CREATE INDEX IF NOT EXISTS idx_review_due ON review_progress(next_review_at)`,
      `CREATE INDEX IF NOT EXISTS idx_history_vocab ON review_history(vocabulary_id)`,
      `CREATE INDEX IF NOT EXISTS idx_history_date ON review_history(reviewed_at)`,
    ],
  },
];

export async function runMigrations(db: Database): Promise<void> {
  const row = await db.first<{ user_version: number }>('PRAGMA user_version');
  const current = row?.user_version ?? 0;
  const pending = MIGRATIONS.filter((m) => m.version > current).sort(
    (a, b) => a.version - b.version,
  );
  for (const migration of pending) {
    await db.transaction(async () => {
      for (const statement of migration.statements) {
        await db.exec(statement);
      }
    });
    await db.exec(`PRAGMA user_version = ${migration.version}`);
  }
}
