import type { Database } from '@/src/database/types';
import {
  initialReviewState,
  scheduleReview,
  type Sm2State,
} from '@/src/domain/spaced-repetition/sm2';
import type {
  Rating,
  ReviewHistoryRecord,
  ReviewProgress,
  ReviewStatus,
} from '@/src/types/models';
import { uuid } from '@/src/utils/id';
import { nowMs } from '@/src/utils/time';

interface ProgressRow {
  vocabulary_id: string;
  repetitions: number;
  easiness_factor: number;
  interval_days: number;
  next_review_at: number;
  last_reviewed_at: number | null;
  status: string;
}

function rowToProgress(row: ProgressRow): ReviewProgress {
  return {
    vocabularyId: row.vocabulary_id,
    repetitions: row.repetitions,
    easinessFactor: row.easiness_factor,
    intervalDays: row.interval_days,
    nextReviewAt: row.next_review_at,
    lastReviewedAt: row.last_reviewed_at,
    status: row.status as ReviewStatus,
  };
}

export async function getProgress(
  db: Database,
  vocabularyId: string,
): Promise<ReviewProgress | null> {
  const row = await db.first<ProgressRow>(
    `SELECT vocabulary_id, repetitions, easiness_factor, interval_days,
            next_review_at, last_reviewed_at, status
     FROM review_progress WHERE vocabulary_id = ?`,
    [vocabularyId],
  );
  return row ? rowToProgress(row) : null;
}

/**
 * Records a review rating atomically: updates review_progress and appends
 * a review_history row inside one transaction.
 */
export async function recordReview(
  db: Database,
  vocabularyId: string,
  rating: Rating,
  now: number = nowMs(),
): Promise<ReviewProgress> {
  return db.transaction(async () => {
    const existing = await getProgress(db, vocabularyId);
    const state: Sm2State = existing
      ? {
          repetitions: existing.repetitions,
          easinessFactor: existing.easinessFactor,
          intervalDays: existing.intervalDays,
        }
      : initialReviewState();

    const scheduled = scheduleReview(state, rating, now);
    const previousInterval = existing?.intervalDays ?? 0;

    await db.run(
      `INSERT INTO review_progress (
        vocabulary_id, repetitions, easiness_factor, interval_days,
        next_review_at, last_reviewed_at, status
      ) VALUES (?, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(vocabulary_id) DO UPDATE SET
        repetitions = excluded.repetitions,
        easiness_factor = excluded.easiness_factor,
        interval_days = excluded.interval_days,
        next_review_at = excluded.next_review_at,
        last_reviewed_at = excluded.last_reviewed_at,
        status = excluded.status`,
      [
        vocabularyId,
        scheduled.repetitions,
        scheduled.easinessFactor,
        scheduled.intervalDays,
        scheduled.nextReviewAt,
        scheduled.lastReviewedAt,
        scheduled.status,
      ],
    );

    await db.run(
      `INSERT INTO review_history (
        id, vocabulary_id, rating, reviewed_at,
        previous_interval, next_interval
      ) VALUES (?, ?, ?, ?, ?, ?)`,
      [
        uuid(),
        vocabularyId,
        rating,
        now,
        previousInterval,
        scheduled.intervalDays,
      ],
    );

    return {
      vocabularyId,
      repetitions: scheduled.repetitions,
      easinessFactor: scheduled.easinessFactor,
      intervalDays: scheduled.intervalDays,
      nextReviewAt: scheduled.nextReviewAt,
      lastReviewedAt: scheduled.lastReviewedAt,
      status: scheduled.status,
    };
  });
}

export interface DueCard {
  vocabularyId: string;
  japanese: string;
  hiragana: string | null;
  katakana: string | null;
  romaji: string | null;
  meaning: string;
  partOfSpeech: string | null;
  jlptLevel: string | null;
  exampleJapanese: string | null;
  exampleEnglish: string | null;
  notes: string | null;
  tags: string | null;
  repetitions: number;
  intervalDays: number;
  nextReviewAt: number;
  isNew: boolean;
  audioPath: string | null;
}

interface DueRow {
  vocabulary_id: string;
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
  repetitions: number | null;
  interval_days: number | null;
  next_review_at: number | null;
  audio_path: string | null;
}

/**
 * Cards due for review: anything whose next_review_at <= now, plus brand-new
 * words that have never been studied (when includeNew is true).
 */
export async function getDueCards(
  db: Database,
  options: { deckId?: string; now?: number; includeNew?: boolean; limit?: number } = {},
): Promise<DueCard[]> {
  const now = options.now ?? nowMs();
  const params: (string | number)[] = [now];
  let deckJoin = '';
  if (options.deckId) {
    deckJoin = `JOIN deck_vocabulary dv ON dv.vocabulary_id = v.id AND dv.deck_id = ?`;
    params.push(options.deckId);
  }
  const newClause = options.includeNew
    ? 'OR rp.next_review_at IS NULL'
    : '';
  let sql = `
    SELECT v.id AS vocabulary_id, v.japanese, v.hiragana, v.katakana, v.romaji,
           v.meaning, v.part_of_speech, v.jlpt_level, v.example_japanese,
           v.example_english, v.notes, v.tags,
           rp.repetitions, rp.interval_days, rp.next_review_at,
           (SELECT local_path FROM audio_assets aa
            WHERE aa.vocabulary_id = v.id ORDER BY aa.created_at DESC LIMIT 1) AS audio_path
    FROM vocabulary v
    LEFT JOIN review_progress rp ON rp.vocabulary_id = v.id
    ${deckJoin}
    WHERE v.deleted_at IS NULL AND (rp.next_review_at <= ? ${newClause})
    ORDER BY CASE WHEN rp.next_review_at > 0 THEN 0 ELSE 1 END,
             rp.next_review_at ASC, v.created_at ASC`;
  if (options.limit) {
    sql += ' LIMIT ?';
    params.push(options.limit);
  }
  const rows = await db.all<DueRow>(sql, params);
  return rows.map((r) => ({
    vocabularyId: r.vocabulary_id,
    japanese: r.japanese,
    hiragana: r.hiragana,
    katakana: r.katakana,
    romaji: r.romaji,
    meaning: r.meaning,
    partOfSpeech: r.part_of_speech,
    jlptLevel: r.jlpt_level,
    exampleJapanese: r.example_japanese,
    exampleEnglish: r.example_english,
    notes: r.notes,
    tags: r.tags,
    repetitions: r.repetitions ?? 0,
    intervalDays: r.interval_days ?? 0,
    nextReviewAt: r.next_review_at ?? 0,
    isNew: r.repetitions === null || r.repetitions === 0,
    audioPath: r.audio_path,
  }));
}

export async function countDue(
  db: Database,
  options: { deckId?: string; now?: number; includeNew?: boolean } = {},
): Promise<number> {
  const now = options.now ?? nowMs();
  const params: (string | number)[] = [now];
  let deckJoin = '';
  if (options.deckId) {
    deckJoin = `JOIN deck_vocabulary dv ON dv.vocabulary_id = v.id AND dv.deck_id = ?`;
    params.push(options.deckId);
  }
  const newClause = options.includeNew ? 'OR rp.next_review_at IS NULL' : '';
  const row = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count
     FROM vocabulary v
     LEFT JOIN review_progress rp ON rp.vocabulary_id = v.id
     ${deckJoin}
     WHERE v.deleted_at IS NULL AND (rp.next_review_at <= ? ${newClause})`,
    params,
  );
  return row?.count ?? 0;
}

export async function getReviewHistory(
  db: Database,
  vocabularyId: string,
  limit = 50,
): Promise<ReviewHistoryRecord[]> {
  const rows = await db.all<{
    id: string;
    vocabulary_id: string;
    rating: number;
    reviewed_at: number;
    previous_interval: number;
    next_interval: number;
  }>(
    `SELECT id, vocabulary_id, rating, reviewed_at, previous_interval, next_interval
     FROM review_history WHERE vocabulary_id = ? ORDER BY reviewed_at DESC LIMIT ?`,
    [vocabularyId, limit],
  );
  return rows.map((r) => ({
    id: r.id,
    vocabularyId: r.vocabulary_id,
    rating: r.rating as Rating,
    reviewedAt: r.reviewed_at,
    previousInterval: r.previous_interval,
    nextInterval: r.next_interval,
  }));
}
