import type { Database } from '@/src/database/types';
import type { BackupData } from '@/src/domain/services/backup-schema';
import type {
  AudioSource,
  JlptLevel,
  PartOfSpeech,
  Rating,
  ReviewStatus,
} from '@/src/types/models';

interface DeckRow {
  id: string; name: string; description: string | null; jlpt_level: string | null;
  color: string | null; created_at: number; updated_at: number;
}
interface VocabularyRow {
  id: string; japanese: string; hiragana: string | null; katakana: string | null;
  romaji: string | null; meaning: string; part_of_speech: string | null;
  jlpt_level: string | null; example_japanese: string | null;
  example_english: string | null; notes: string | null; tags: string | null;
  created_at: number; updated_at: number; deleted_at: number | null;
}
interface DeckVocabularyRow {
  deck_id: string; vocabulary_id: string; position: number; created_at: number;
}
interface AudioRow {
  id: string; vocabulary_id: string; local_path: string; mime_type: string | null;
  duration_ms: number | null; source: string; created_at: number;
}
interface ProgressRow {
  vocabulary_id: string; repetitions: number; easiness_factor: number;
  interval_days: number; next_review_at: number; last_reviewed_at: number | null;
  status: string;
}
interface HistoryRow {
  id: string; vocabulary_id: string; rating: number; reviewed_at: number;
  previous_interval: number; next_interval: number;
}

/** Dumps every table into the portable camelCase backup format. */
export async function exportAll(db: Database): Promise<BackupData> {
  const [decks, vocabulary, deckVocabulary, audioAssets, reviewProgress, reviewHistory, settingsRows] =
    await Promise.all([
      db.all<DeckRow>(`SELECT * FROM decks ORDER BY created_at`),
      db.all<VocabularyRow>(`SELECT * FROM vocabulary ORDER BY created_at`),
      db.all<DeckVocabularyRow>(`SELECT * FROM deck_vocabulary ORDER BY deck_id, position`),
      db.all<AudioRow>(`SELECT * FROM audio_assets ORDER BY created_at`),
      db.all<ProgressRow>(`SELECT * FROM review_progress`),
      db.all<HistoryRow>(`SELECT * FROM review_history ORDER BY reviewed_at`),
      db.all<{ key: string; value: string }>(`SELECT key, value FROM user_settings`),
    ]);

  return {
    decks: decks.map((r) => ({
      id: r.id, name: r.name, description: r.description,
      jlptLevel: r.jlpt_level as JlptLevel | null, color: r.color,
      createdAt: r.created_at, updatedAt: r.updated_at,
    })),
    vocabulary: vocabulary.map((r) => ({
      id: r.id, japanese: r.japanese, hiragana: r.hiragana, katakana: r.katakana,
      romaji: r.romaji, meaning: r.meaning,
      partOfSpeech: r.part_of_speech as PartOfSpeech | null,
      jlptLevel: r.jlpt_level as JlptLevel | null,
      exampleJapanese: r.example_japanese, exampleEnglish: r.example_english,
      notes: r.notes, tags: r.tags,
      createdAt: r.created_at, updatedAt: r.updated_at, deletedAt: r.deleted_at,
    })),
    deckVocabulary: deckVocabulary.map((r) => ({
      deckId: r.deck_id, vocabularyId: r.vocabulary_id,
      position: r.position, createdAt: r.created_at,
    })),
    audioAssets: audioAssets.map((r) => ({
      id: r.id, vocabularyId: r.vocabulary_id, localPath: r.local_path,
      mimeType: r.mime_type, durationMs: r.duration_ms,
      source: r.source as AudioSource, createdAt: r.created_at,
    })),
    reviewProgress: reviewProgress.map((r) => ({
      vocabularyId: r.vocabulary_id, repetitions: r.repetitions,
      easinessFactor: r.easiness_factor, intervalDays: r.interval_days,
      nextReviewAt: r.next_review_at, lastReviewedAt: r.last_reviewed_at,
      status: r.status as ReviewStatus,
    })),
    reviewHistory: reviewHistory.map((r) => ({
      id: r.id, vocabularyId: r.vocabulary_id, rating: r.rating as Rating,
      reviewedAt: r.reviewed_at, previousInterval: r.previous_interval,
      nextInterval: r.next_interval,
    })),
    settings: Object.fromEntries(settingsRows.map((r) => [r.key, r.value])),
  };
}
