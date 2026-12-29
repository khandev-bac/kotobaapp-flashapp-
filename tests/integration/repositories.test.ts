import { beforeEach, describe, expect, it } from 'vitest';

import { createTestDatabase } from '@/tests/helpers/sqljs-db';
import type { Database } from '@/src/database/types';
import {
  addVocabularyToDeck,
  countDeckWords,
  createDeck,
  deleteDeck,
  getDeckById,
  listDeckSummaries,
  listDeckVocabularyIds,
  removeVocabularyFromDeck,
} from '@/src/database/repositories/decks.repository';
import {
  countDue,
  getDueCards,
  getProgress,
  getReviewHistory,
  recordReview,
} from '@/src/database/repositories/review.repository';
import {
  createVocabulary,
  deleteVocabulary,
  findByJapanese,
  getVocabularyById,
  listVocabulary,
  updateVocabulary,
} from '@/src/database/repositories/vocabulary.repository';
import { getDashboardStats } from '@/src/database/repositories/stats.repository';
import { exportAll } from '@/src/database/repositories/backup.repository';
import { DAY_MS } from '@/src/utils/time';

let db: Database;

beforeEach(async () => {
  db = await createTestDatabase();
});

describe('vocabulary repository', () => {
  it('creates and retrieves a word', async () => {
    const v = await createVocabulary(db, {
      japanese: '食べる',
      hiragana: 'たべる',
      meaning: 'to eat',
      jlptLevel: 'N5',
    });
    expect(v.id).toBeTruthy();
    const fetched = await getVocabularyById(db, v.id);
    expect(fetched?.japanese).toBe('食べる');
    expect(fetched?.jlptLevel).toBe('N5');
  });

  it('updates fields', async () => {
    const v = await createVocabulary(db, { japanese: '猫', meaning: 'cat' });
    await updateVocabulary(db, v.id, { meaning: 'cat (animal)', romaji: 'neko' });
    const fetched = await getVocabularyById(db, v.id);
    expect(fetched?.meaning).toBe('cat (animal)');
    expect(fetched?.romaji).toBe('neko');
  });

  it('soft-deletes and hides from lists', async () => {
    const v = await createVocabulary(db, { japanese: '犬', meaning: 'dog' });
    await deleteVocabulary(db, v.id);
    expect(await getVocabularyById(db, v.id)).toBeNull();
    expect(await listVocabulary(db)).toHaveLength(0);
    // still findable for duplicate checks? findByJapanese excludes deleted too
    expect(await findByJapanese(db, '犬')).toBeNull();
  });

  it('searches across japanese and english', async () => {
    await createVocabulary(db, { japanese: '食べる', hiragana: 'たべる', meaning: 'to eat' });
    await createVocabulary(db, { japanese: '飲む', meaning: 'to drink' });
    expect(await listVocabulary(db, { search: 'たべ' })).toHaveLength(1);
    expect(await listVocabulary(db, { search: 'drink' })).toHaveLength(1);
    expect(await listVocabulary(db, { jlptLevel: 'N5' })).toHaveLength(0);
  });

  it('detects duplicates by japanese text', async () => {
    await createVocabulary(db, { japanese: '水', meaning: 'water' });
    const dup = await findByJapanese(db, '水');
    expect(dup).not.toBeNull();
  });
});

describe('decks repository', () => {
  it('creates decks and assigns vocabulary', async () => {
    const deck = await createDeck(db, { name: 'Food', jlptLevel: 'N5' });
    const v = await createVocabulary(db, { japanese: 'パン', meaning: 'bread' });
    await addVocabularyToDeck(db, deck.id, v.id);
    expect(await countDeckWords(db, deck.id)).toBe(1);
    expect(await listDeckVocabularyIds(db, deck.id)).toEqual([v.id]);
  });

  it('deleting a deck keeps vocabulary', async () => {
    const deck = await createDeck(db, { name: 'Temp' });
    const v = await createVocabulary(db, { japanese: '本', meaning: 'book' });
    await addVocabularyToDeck(db, deck.id, v.id);
    await deleteDeck(db, deck.id);
    expect(await getDeckById(db, deck.id)).toBeNull();
    expect(await getVocabularyById(db, v.id)).not.toBeNull();
    expect(await listVocabulary(db, { deckId: deck.id })).toHaveLength(0);
  });

  it('removes words from a deck', async () => {
    const deck = await createDeck(db, { name: 'D' });
    const v = await createVocabulary(db, { japanese: '車', meaning: 'car' });
    await addVocabularyToDeck(db, deck.id, v.id);
    await removeVocabularyFromDeck(db, deck.id, v.id);
    expect(await countDeckWords(db, deck.id)).toBe(0);
    const summaries = await listDeckSummaries(db);
    expect(summaries[0].wordCount).toBe(0);
  });
});

describe('spaced repetition persistence', () => {
  it('records reviews and computes due cards', async () => {
    const v = await createVocabulary(db, { japanese: '行く', meaning: 'to go' });
    const now = Date.now();

    // New words are due immediately.
    expect(await countDue(db, { now })).toBe(1);

    const progress = await recordReview(db, v.id, 2, now);
    expect(progress.repetitions).toBe(1);
    expect(progress.intervalDays).toBe(1);
    expect(progress.nextReviewAt).toBe(now + DAY_MS);

    // No longer due.
    expect(await countDue(db, { now: now + 1000 })).toBe(0);
    // Due again after the interval.
    expect(await countDue(db, { now: now + DAY_MS + 1 })).toBe(1);

    const history = await getReviewHistory(db, v.id);
    expect(history).toHaveLength(1);
    expect(history[0].rating).toBe(2);
    expect(history[0].previousInterval).toBe(0);
    expect(history[0].nextInterval).toBe(1);

    const stored = await getProgress(db, v.id);
    expect(stored?.status).toBe('learning');
  });

  it('Again reschedules quickly and preserves history', async () => {
    const v = await createVocabulary(db, { japanese: '見る', meaning: 'to see' });
    const now = Date.now();
    await recordReview(db, v.id, 2, now);
    const p2 = await recordReview(db, v.id, 0, now + DAY_MS);
    expect(p2.repetitions).toBe(0);
    expect(p2.nextReviewAt).toBe(now + DAY_MS + 10 * 60 * 1000);
    expect(await getReviewHistory(db, v.id)).toHaveLength(2);
  });

  it('getDueCards returns card details for the study screen', async () => {
    const v = await createVocabulary(db, {
      japanese: '話す',
      meaning: 'to speak',
      exampleJapanese: '日本語を話します。',
    });
    const cards = await getDueCards(db, { now: Date.now() });
    expect(cards).toHaveLength(1);
    expect(cards[0].vocabularyId).toBe(v.id);
    expect(cards[0].isNew).toBe(true);
  });
});

describe('statistics', () => {
  it('computes dashboard aggregates', async () => {
    await createVocabulary(db, { japanese: 'a', meaning: 'a' });
    await createVocabulary(db, { japanese: 'b', meaning: 'b' });
    const stats = await getDashboardStats(db, 20);
    expect(stats.totalWords).toBe(2);
    expect(stats.wordsLearned).toBe(0);
    expect(stats.dueToday).toBe(2);
    expect(stats.weeklyActivity).toHaveLength(7);
  });
});

describe('backup export', () => {
  it('dumps all tables into portable format', async () => {
    const deck = await createDeck(db, { name: 'D' });
    const v = await createVocabulary(db, { japanese: 'x', meaning: 'y' });
    await addVocabularyToDeck(db, deck.id, v.id);
    await recordReview(db, v.id, 3, Date.now());

    const data = await exportAll(db);
    expect(data.decks).toHaveLength(1);
    expect(data.vocabulary).toHaveLength(1);
    expect(data.deckVocabulary).toHaveLength(1);
    expect(data.reviewProgress).toHaveLength(1);
    expect(data.reviewHistory).toHaveLength(1);
  });
});
