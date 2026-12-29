import type { Database } from '@/src/database/types';
import type { Deck, JlptLevel, NewDeck } from '@/src/types/models';
import { uuid } from '@/src/utils/id';
import { nowMs } from '@/src/utils/time';

interface DeckRow {
  id: string;
  name: string;
  description: string | null;
  jlpt_level: string | null;
  color: string | null;
  created_at: number;
  updated_at: number;
}

function rowToDeck(row: DeckRow): Deck {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    jlptLevel: row.jlpt_level as JlptLevel | null,
    color: row.color,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

export async function listDecks(db: Database): Promise<Deck[]> {
  const rows = await db.all<DeckRow>(
    `SELECT id, name, description, jlpt_level, color, created_at, updated_at
     FROM decks ORDER BY name COLLATE NOCASE ASC`,
  );
  return rows.map(rowToDeck);
}

export async function getDeckById(db: Database, id: string): Promise<Deck | null> {
  const row = await db.first<DeckRow>(
    `SELECT id, name, description, jlpt_level, color, created_at, updated_at
     FROM decks WHERE id = ?`,
    [id],
  );
  return row ? rowToDeck(row) : null;
}

export async function createDeck(db: Database, input: NewDeck): Promise<Deck> {
  const now = nowMs();
  const id = uuid();
  await db.run(
    `INSERT INTO decks (id, name, description, jlpt_level, color, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.name.trim(),
      input.description ?? null,
      input.jlptLevel ?? null,
      input.color ?? null,
      now,
      now,
    ],
  );
  const deck = await getDeckById(db, id);
  if (!deck) throw new Error('Failed to create deck');
  return deck;
}

export async function updateDeck(
  db: Database,
  id: string,
  input: Partial<NewDeck>,
): Promise<void> {
  const fields: string[] = [];
  const params: (string | number | null)[] = [];
  if ('name' in input) {
    fields.push('name = ?');
    params.push(input.name?.trim() || '');
  }
  if ('description' in input) {
    fields.push('description = ?');
    params.push(input.description ?? null);
  }
  if ('jlptLevel' in input) {
    fields.push('jlpt_level = ?');
    params.push(input.jlptLevel ?? null);
  }
  if ('color' in input) {
    fields.push('color = ?');
    params.push(input.color ?? null);
  }
  if (fields.length === 0) return;
  fields.push('updated_at = ?');
  params.push(nowMs(), id);
  await db.run(`UPDATE decks SET ${fields.join(', ')} WHERE id = ?`, params);
}

/** Deletes the deck and its deck_vocabulary links. Vocabulary rows are untouched. */
export async function deleteDeck(db: Database, id: string): Promise<void> {
  await db.run(`DELETE FROM deck_vocabulary WHERE deck_id = ?`, [id]);
  await db.run(`DELETE FROM decks WHERE id = ?`, [id]);
}

export async function addVocabularyToDeck(
  db: Database,
  deckId: string,
  vocabularyId: string,
): Promise<void> {
  const positionRow = await db.first<{ max_pos: number | null }>(
    `SELECT MAX(position) AS max_pos FROM deck_vocabulary WHERE deck_id = ?`,
    [deckId],
  );
  await db.run(
    `INSERT OR IGNORE INTO deck_vocabulary (deck_id, vocabulary_id, position, created_at)
     VALUES (?, ?, ?, ?)`,
    [deckId, vocabularyId, (positionRow?.max_pos ?? -1) + 1, nowMs()],
  );
}

export async function removeVocabularyFromDeck(
  db: Database,
  deckId: string,
  vocabularyId: string,
): Promise<void> {
  await db.run(
    `DELETE FROM deck_vocabulary WHERE deck_id = ? AND vocabulary_id = ?`,
    [deckId, vocabularyId],
  );
}

export async function countDeckWords(db: Database, deckId: string): Promise<number> {
  const row = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM deck_vocabulary dv
     JOIN vocabulary v ON v.id = dv.vocabulary_id
     WHERE dv.deck_id = ? AND v.deleted_at IS NULL`,
    [deckId],
  );
  return row?.count ?? 0;
}

export interface DeckSummary extends Deck {
  wordCount: number;
  dueCount: number;
}

export async function listDeckSummaries(db: Database): Promise<DeckSummary[]> {
  const decks = await listDecks(db);
  const summaries: DeckSummary[] = [];
  for (const deck of decks) {
    const wordCount = await countDeckWords(db, deck.id);
    const due = await db.first<{ count: number }>(
      `SELECT COUNT(*) AS count FROM deck_vocabulary dv
       JOIN review_progress rp ON rp.vocabulary_id = dv.vocabulary_id
       JOIN vocabulary v ON v.id = dv.vocabulary_id
       WHERE dv.deck_id = ? AND v.deleted_at IS NULL AND rp.next_review_at <= ?`,
      [deck.id, nowMs()],
    );
    summaries.push({ ...deck, wordCount, dueCount: due?.count ?? 0 });
  }
  return summaries;
}

/** IDs of non-deleted vocabulary in a deck. */
export async function listDeckVocabularyIds(
  db: Database,
  deckId: string,
): Promise<string[]> {
  const rows = await db.all<{ vocabulary_id: string }>(
    `SELECT dv.vocabulary_id FROM deck_vocabulary dv
     JOIN vocabulary v ON v.id = dv.vocabulary_id
     WHERE dv.deck_id = ? AND v.deleted_at IS NULL
     ORDER BY dv.position ASC`,
    [deckId],
  );
  return rows.map((r) => r.vocabulary_id);
}
