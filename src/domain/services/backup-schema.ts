import { z } from 'zod';

import { JLPT_LEVELS, PARTS_OF_SPEECH, REVIEW_RATINGS, REVIEW_STATUSES, AUDIO_SOURCES } from '@/src/types/models';

export const BACKUP_FORMAT_VERSION = 1;
export const BACKUP_APP_VERSION = '1.0.0';
export const BACKUP_DATA_FILE = 'data.json';
export const BACKUP_AUDIO_PREFIX = 'audio/';

const nullableString = z.string().nullable();
const timestamp = z.number().int().nonnegative();

export const backupDeckSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  description: nullableString,
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  color: nullableString,
  createdAt: timestamp,
  updatedAt: timestamp,
});

export const backupVocabularySchema = z.object({
  id: z.string().min(1),
  japanese: z.string().min(1),
  hiragana: nullableString,
  katakana: nullableString,
  romaji: nullableString,
  meaning: z.string().min(1),
  partOfSpeech: z.enum(PARTS_OF_SPEECH).nullable(),
  jlptLevel: z.enum(JLPT_LEVELS).nullable(),
  exampleJapanese: nullableString,
  exampleEnglish: nullableString,
  notes: nullableString,
  tags: nullableString,
  createdAt: timestamp,
  updatedAt: timestamp,
  deletedAt: timestamp.nullable(),
});

export const backupDeckVocabularySchema = z.object({
  deckId: z.string().min(1),
  vocabularyId: z.string().min(1),
  position: z.number().int(),
  createdAt: timestamp,
});

export const backupAudioAssetSchema = z.object({
  id: z.string().min(1),
  vocabularyId: z.string().min(1),
  localPath: z.string().min(1),
  mimeType: nullableString,
  durationMs: z.number().int().nullable(),
  source: z.enum(AUDIO_SOURCES),
  createdAt: timestamp,
});

export const backupReviewProgressSchema = z.object({
  vocabularyId: z.string().min(1),
  repetitions: z.number().int().nonnegative(),
  easinessFactor: z.number().positive(),
  intervalDays: z.number().int().nonnegative(),
  nextReviewAt: timestamp,
  lastReviewedAt: timestamp.nullable(),
  status: z.enum(REVIEW_STATUSES),
});

export const backupReviewHistorySchema = z.object({
  id: z.string().min(1),
  vocabularyId: z.string().min(1),
  rating: z.union([
    z.literal(REVIEW_RATINGS.AGAIN),
    z.literal(REVIEW_RATINGS.HARD),
    z.literal(REVIEW_RATINGS.GOOD),
    z.literal(REVIEW_RATINGS.EASY),
  ]),
  reviewedAt: timestamp,
  previousInterval: z.number().int().nonnegative(),
  nextInterval: z.number().int().nonnegative(),
});

export const backupSettingsSchema = z.record(z.string(), z.string());

export const backupDataSchema = z.object({
  decks: z.array(backupDeckSchema),
  vocabulary: z.array(backupVocabularySchema),
  deckVocabulary: z.array(backupDeckVocabularySchema),
  audioAssets: z.array(backupAudioAssetSchema),
  reviewProgress: z.array(backupReviewProgressSchema),
  reviewHistory: z.array(backupReviewHistorySchema),
  settings: backupSettingsSchema,
});

export type BackupData = z.infer<typeof backupDataSchema>;

export const backupManifestSchema = z.object({
  format: z.literal('kotoba-backup'),
  formatVersion: z.number().int().positive(),
  appVersion: z.string(),
  exportedAt: timestamp,
  includes: z.array(z.string()),
});

export type BackupManifest = z.infer<typeof backupManifestSchema>;

export interface BackupFile {
  manifest: BackupManifest;
  data: BackupData;
  /** Map of archive entry name -> bytes for audio files. */
  audioFiles: Map<string, Uint8Array>;
}

/**
 * Validate a ZIP entry name against path traversal. Returns the sanitized
 * relative path, or null if the entry is unsafe.
 */
export function sanitizeArchivePath(name: string): string | null {
  if (!name || name.includes('\0')) return null;
  const normalized = name.replace(/\\/g, '/');
  if (normalized.startsWith('/') || /^[a-zA-Z]:/.test(normalized)) return null;
  const segments = normalized.split('/').filter((s) => s.length > 0);
  if (segments.some((s) => s === '..' || s === '.')) return null;
  return segments.join('/');
}

/** Validate a stored audio local_path before writing it to disk. */
export function sanitizeAudioLocalPath(localPath: string): string | null {
  if (!localPath.startsWith(BACKUP_AUDIO_PREFIX)) return null;
  const rest = localPath.slice(BACKUP_AUDIO_PREFIX.length);
  if (!rest || rest.includes('/')) return null;
  if (!/^[\w.-]+$/.test(rest)) return null;
  return localPath;
}
