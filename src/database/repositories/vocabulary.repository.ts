import type { Database } from '@/src/database/types';
import type {
  JlptLevel,
  NewVocabulary,
  PartOfSpeech,
  Vocabulary,
  VocabularyUpdate,
} from '@/src/types/models';
import { uuid } from '@/src/utils/id';
import { nowMs } from '@/src/utils/time';

interface VocabularyRow {
  id: string;
  japanese: string;
  hiragana: string | null;
  katakana: string | null;
  romaji: string | null;
  meaning: string;
  part_of_speech: string | null;
  jlpt_level: string | null;
  example_japanese: string | null;
  example_english: string | null;
  notes: string | null;
  tags: string | null;
  created_at: number;
  updated_at: number;
  deleted_at: number | null;
}

function rowToVocabulary(row: VocabularyRow): Vocabulary {
  return {
    id: row.id,
    japanese: row.japanese,
    hiragana: row.hiragana,
    katakana: row.katakana,
    romaji: row.romaji,
    meaning: row.meaning,
    partOfSpeech: row.part_of_speech as PartOfSpeech | null,
    jlptLevel: row.jlpt_level as JlptLevel | null,
    exampleJapanese: row.example_japanese,
    exampleEnglish: row.example_english,
    notes: row.notes,
    tags: row.tags,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    deletedAt: row.deleted_at,
  };
}

const SELECT = `SELECT id, japanese, hiragana, katakana, romaji, meaning,
  part_of_speech, jlpt_level, example_japanese, example_english, notes, tags,
  created_at, updated_at, deleted_at FROM vocabulary`;

function emptyToNull(value: string | null | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

export interface VocabularyListOptions {
  search?: string;
  jlptLevel?: JlptLevel | null;
  deckId?: string;
  partOfSpeech?: PartOfSpeech | null;
  tag?: string;
  sort?: 'newest' | 'oldest' | 'japanese' | 'meaning';
  limit?: number;
  offset?: number;
  includeDeleted?: boolean;
}

function buildFilters(options: VocabularyListOptions): {
  where: string[];
  params: (string | number)[];
} {
  const where: string[] = [];
  const params: (string | number)[] = [];

  if (!options.includeDeleted) {
    where.push('v.deleted_at IS NULL');
  }
  if (options.search?.trim()) {
    where.push(
      `(v.japanese LIKE ? OR v.hiragana LIKE ? OR v.katakana LIKE ? OR v.romaji LIKE ? OR v.meaning LIKE ?)`,
    );
    const q = `%${options.search.trim()}%`;
    params.push(q, q, q, q, q);
  }
  if (options.jlptLevel) {
    where.push('v.jlpt_level = ?');
    params.push(options.jlptLevel);
  }
  if (options.partOfSpeech) {
    where.push('v.part_of_speech = ?');
    params.push(options.partOfSpeech);
  }
  if (options.tag?.trim()) {
    where.push(`(',' || COALESCE(v.tags, '') || ',') LIKE ?`);
    params.push(`%,${options.tag.trim()},%`);
  }
  if (options.deckId) {
    where.push(
      `v.id IN (SELECT vocabulary_id FROM deck_vocabulary WHERE deck_id = ?)`,
    );
    params.push(options.deckId);
  }
  return { where, params };
}

export async function listVocabulary(
  db: Database,
  options: VocabularyListOptions = {},
): Promise<Vocabulary[]> {
  const { where, params } = buildFilters(options);

  const orderBy = {
    newest: 'v.created_at DESC',
    oldest: 'v.created_at ASC',
    japanese: 'v.japanese ASC',
    meaning: 'v.meaning ASC',
  }[options.sort ?? 'newest'];

  let sql = `${SELECT} v WHERE ${where.length ? where.join(' AND ') : '1=1'} ORDER BY ${orderBy}`;
  if (options.limit) {
    sql += ' LIMIT ? OFFSET ?';
    params.push(options.limit, options.offset ?? 0);
  }
  const rows = await db.all<VocabularyRow>(sql, params);
  return rows.map(rowToVocabulary);
}

export async function countVocabulary(
  db: Database,
  options: Omit<VocabularyListOptions, 'limit' | 'offset' | 'sort'> = {},
): Promise<number> {
  const { where, params } = buildFilters(options);
  const row = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM vocabulary v WHERE ${where.length ? where.join(' AND ') : '1=1'}`,
    params,
  );
  return row?.count ?? 0;
}

export async function getVocabularyById(
  db: Database,
  id: string,
): Promise<Vocabulary | null> {
  const row = await db.first<VocabularyRow>(
    `${SELECT} WHERE id = ? AND deleted_at IS NULL`,
    [id],
  );
  return row ? rowToVocabulary(row) : null;
}

export async function findByJapanese(
  db: Database,
  japanese: string,
): Promise<Vocabulary | null> {
  const row = await db.first<VocabularyRow>(
    `${SELECT} WHERE japanese = ? AND deleted_at IS NULL LIMIT 1`,
    [japanese.trim()],
  );
  return row ? rowToVocabulary(row) : null;
}

export async function getRecentVocabulary(
  db: Database,
  limit = 5,
): Promise<Vocabulary[]> {
  return listVocabulary(db, { sort: 'newest', limit });
}

export async function createVocabulary(
  db: Database,
  input: NewVocabulary,
): Promise<Vocabulary> {
  const now = nowMs();
  const id = uuid();
  await db.run(
    `INSERT INTO vocabulary (
      id, japanese, hiragana, katakana, romaji, meaning, part_of_speech,
      jlpt_level, example_japanese, example_english, notes, tags,
      created_at, updated_at, deleted_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)`,
    [
      id,
      input.japanese.trim(),
      emptyToNull(input.hiragana),
      emptyToNull(input.katakana),
      emptyToNull(input.romaji),
      input.meaning.trim(),
      input.partOfSpeech ?? null,
      input.jlptLevel ?? null,
      emptyToNull(input.exampleJapanese),
      emptyToNull(input.exampleEnglish),
      emptyToNull(input.notes),
      emptyToNull(input.tags),
      now,
      now,
    ],
  );
  // New words start with a review_progress row so due-queries are uniform.
  await db.run(
    `INSERT OR IGNORE INTO review_progress (
      vocabulary_id, repetitions, easiness_factor, interval_days,
      next_review_at, last_reviewed_at, status
    ) VALUES (?, 0, 2.5, 0, 0, NULL, 'new')`,
    [id],
  );
  const created = await getVocabularyById(db, id);
  if (!created) throw new Error('Failed to create vocabulary');
  return created;
}

export async function updateVocabulary(
  db: Database,
  id: string,
  input: VocabularyUpdate,
): Promise<void> {
  const fields: string[] = [];
  const params: (string | number | null)[] = [];
  const map: Record<string, keyof VocabularyUpdate> = {
    japanese: 'japanese',
    hiragana: 'hiragana',
    katakana: 'katakana',
    romaji: 'romaji',
    meaning: 'meaning',
    part_of_speech: 'partOfSpeech',
    jlpt_level: 'jlptLevel',
    example_japanese: 'exampleJapanese',
    example_english: 'exampleEnglish',
    notes: 'notes',
    tags: 'tags',
  };
  for (const [column, key] of Object.entries(map)) {
    if (key in input) {
      fields.push(`${column} = ?`);
      const value = input[key];
      params.push(
        typeof value === 'string' ? value.trim() || null : (value ?? null),
      );
    }
  }
  if (fields.length === 0) return;
  fields.push('updated_at = ?');
  params.push(nowMs(), id);
  await db.run(
    `UPDATE vocabulary SET ${fields.join(', ')} WHERE id = ? AND deleted_at IS NULL`,
    params,
  );
}

/** Soft delete: keeps review history intact. */
export async function deleteVocabulary(db: Database, id: string): Promise<void> {
  await db.run(`UPDATE vocabulary SET deleted_at = ? WHERE id = ?`, [
    nowMs(),
    id,
  ]);
}

export async function restoreVocabulary(db: Database, id: string): Promise<void> {
  await db.run(`UPDATE vocabulary SET deleted_at = NULL WHERE id = ?`, [id]);
}
