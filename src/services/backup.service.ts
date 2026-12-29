import * as DocumentPicker from 'expo-document-picker';
import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import JSZip from 'jszip';

import { exportAll } from '@/src/database/repositories/backup.repository';
import type { Database } from '@/src/database/types';
import {
  BACKUP_APP_VERSION,
  BACKUP_DATA_FILE,
  BACKUP_FORMAT_VERSION,
  backupDataSchema,
  backupManifestSchema,
  sanitizeArchivePath,
  sanitizeAudioLocalPath,
  type BackupData,
  type BackupFile,
} from '@/src/domain/services/backup-schema';
import { AUDIO_DIR, resolveAudioFile } from '@/src/services/audio.service';

export interface BackupPreview {
  manifest: BackupFile['manifest'];
  counts: {
    decks: number;
    vocabulary: number;
    deckLinks: number;
    audioAssets: number;
    reviews: number;
  };
  audioFileCount: number;
}

export type ImportMode = 'replace' | 'merge';

export class BackupError extends Error {}

function cacheFile(name: string): File {
  return new File(Paths.cache, name);
}

/** Export the full database + audio files as a ZIP and return its file URI. */
export async function exportBackupZip(db: Database): Promise<string> {
  const data = await exportAll(db);
  const manifest = {
    format: 'kotoba-backup' as const,
    formatVersion: BACKUP_FORMAT_VERSION,
    appVersion: BACKUP_APP_VERSION,
    exportedAt: Date.now(),
    includes: [
      'decks',
      'vocabulary',
      'deck_vocabulary',
      'audio_assets',
      'review_progress',
      'review_history',
      'settings',
      'audio_files',
    ],
  };

  const zip = new JSZip();
  zip.file('manifest.json', JSON.stringify(manifest, null, 2));
  zip.file(BACKUP_DATA_FILE, JSON.stringify(data));

  const audioEntries = await collectAudioFiles(data);
  for (const [entryName, bytes] of audioEntries) {
    zip.file(entryName, bytes);
  }

  const blob = await zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  const out = cacheFile(`kotoba-backup-${Date.now()}.zip`);
  out.write(blob);
  return out.uri;
}

async function collectAudioFiles(
  data: BackupData,
): Promise<Map<string, Uint8Array>> {
  const files = new Map<string, Uint8Array>();
  for (const asset of data.audioAssets) {
    const safe = sanitizeAudioLocalPath(asset.localPath);
    if (!safe) continue;
    try {
      const file = resolveAudioFile(asset.localPath);
      if (!file.info().exists) continue;
      files.set(safe, await file.bytes());
    } catch {
      // Missing audio is skipped; the record is still exported.
    }
  }
  return files;
}

/** Pick a backup/archive file and parse + validate it without touching the DB. */
export async function pickAndParseBackup(): Promise<BackupFile> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/zip', 'application/x-zip-compressed', 'application/octet-stream', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) {
    throw new BackupError('No file selected');
  }
  const asset = result.assets[0];
  const file = new File(asset.uri);
  const bytes = await file.bytes();

  let zip: JSZip;
  try {
    zip = await JSZip.loadAsync(bytes);
  } catch {
    throw new BackupError('The selected file is not a valid ZIP archive.');
  }

  const manifestEntry = zip.file('manifest.json');
  const dataEntry = zip.file(BACKUP_DATA_FILE);
  if (!manifestEntry || !dataEntry) {
    throw new BackupError('Not a Kotoba backup: missing manifest.json or data.json.');
  }

  let manifestRaw: unknown;
  let dataRaw: unknown;
  try {
    manifestRaw = JSON.parse(await manifestEntry.async('string'));
    dataRaw = JSON.parse(await dataEntry.async('string'));
  } catch {
    throw new BackupError('Backup contains invalid JSON.');
  }

  const manifest = backupManifestSchema.safeParse(manifestRaw);
  if (!manifest.success) {
    throw new BackupError('Backup manifest is invalid or from an incompatible format.');
  }
  if (manifest.data.formatVersion > BACKUP_FORMAT_VERSION) {
    throw new BackupError(
      `Backup format v${manifest.data.formatVersion} is newer than this app supports (v${BACKUP_FORMAT_VERSION}).`,
    );
  }

  const data = backupDataSchema.safeParse(dataRaw);
  if (!data.success) {
    throw new BackupError('Backup data failed validation.');
  }

  // Collect + validate audio entries, rejecting path traversal.
  const audioFiles = new Map<string, Uint8Array>();
  const audioNames = new Set<string>();
  zip.forEach((relativePath, entry) => {
    if (entry.dir) return;
    const safe = sanitizeArchivePath(relativePath);
    if (!safe) {
      throw new BackupError(`Unsafe path in archive: ${relativePath}`);
    }
    if (safe.startsWith(`${AUDIO_DIR}/`)) {
      audioNames.add(safe);
    }
  });
  for (const name of audioNames) {
    const entry = zip.file(name);
    if (!entry) continue;
    audioFiles.set(name, await entry.async('uint8array'));
  }

  return { manifest: manifest.data, data: data.data, audioFiles };
}

export function previewBackup(file: BackupFile): BackupPreview {
  return {
    manifest: file.manifest,
    counts: {
      decks: file.data.decks.length,
      vocabulary: file.data.vocabulary.length,
      deckLinks: file.data.deckVocabulary.length,
      audioAssets: file.data.audioAssets.length,
      reviews: file.data.reviewHistory.length,
    },
    audioFileCount: file.audioFiles.size,
  };
}

/** Restore a parsed backup. 'replace' wipes existing data first. */
export async function importBackup(
  db: Database,
  file: BackupFile,
  mode: ImportMode,
): Promise<void> {
  const data = file.data;

  await db.transaction(async () => {
    if (mode === 'replace') {
      await db.exec(`DELETE FROM review_history`);
      await db.exec(`DELETE FROM review_progress`);
      await db.exec(`DELETE FROM audio_assets`);
      await db.exec(`DELETE FROM deck_vocabulary`);
      await db.exec(`DELETE FROM vocabulary`);
      await db.exec(`DELETE FROM decks`);
      await db.exec(`DELETE FROM user_settings`);
    }

    for (const [key, value] of Object.entries(data.settings)) {
      await db.run(
        `INSERT INTO user_settings (key, value, updated_at) VALUES (?, ?, ?)
         ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
        [key, value, Date.now()],
      );
    }

    for (const d of data.decks) {
      await db.run(
        `INSERT INTO decks (id, name, description, jlpt_level, color, created_at, updated_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, description=excluded.description,
           jlpt_level=excluded.jlpt_level, color=excluded.color, updated_at=excluded.updated_at`,
        [d.id, d.name, d.description, d.jlptLevel, d.color, d.createdAt, d.updatedAt],
      );
    }
    for (const v of data.vocabulary) {
      await db.run(
        `INSERT INTO vocabulary (id, japanese, hiragana, katakana, romaji, meaning,
           part_of_speech, jlpt_level, example_japanese, example_english, notes, tags,
           created_at, updated_at, deleted_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET japanese=excluded.japanese, hiragana=excluded.hiragana,
           katakana=excluded.katakana, romaji=excluded.romaji, meaning=excluded.meaning,
           part_of_speech=excluded.part_of_speech, jlpt_level=excluded.jlpt_level,
           example_japanese=excluded.example_japanese, example_english=excluded.example_english,
           notes=excluded.notes, tags=excluded.tags, created_at=excluded.created_at,
           updated_at=excluded.updated_at, deleted_at=excluded.deleted_at`,
        [
          v.id, v.japanese, v.hiragana, v.katakana, v.romaji, v.meaning,
          v.partOfSpeech, v.jlptLevel, v.exampleJapanese, v.exampleEnglish,
          v.notes, v.tags, v.createdAt, v.updatedAt, v.deletedAt,
        ],
      );
    }
    for (const dv of data.deckVocabulary) {
      await db.run(
        `INSERT OR IGNORE INTO deck_vocabulary (deck_id, vocabulary_id, position, created_at)
         VALUES (?, ?, ?, ?)`,
        [dv.deckId, dv.vocabularyId, dv.position, dv.createdAt],
      );
    }
    for (const rp of data.reviewProgress) {
      await db.run(
        `INSERT INTO review_progress (vocabulary_id, repetitions, easiness_factor,
           interval_days, next_review_at, last_reviewed_at, status)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(vocabulary_id) DO UPDATE SET repetitions=excluded.repetitions,
           easiness_factor=excluded.easiness_factor, interval_days=excluded.interval_days,
           next_review_at=excluded.next_review_at, last_reviewed_at=excluded.last_reviewed_at,
           status=excluded.status`,
        [
          rp.vocabularyId, rp.repetitions, rp.easinessFactor, rp.intervalDays,
          rp.nextReviewAt, rp.lastReviewedAt, rp.status,
        ],
      );
    }
    for (const h of data.reviewHistory) {
      await db.run(
        `INSERT OR IGNORE INTO review_history (id, vocabulary_id, rating, reviewed_at,
           previous_interval, next_interval) VALUES (?, ?, ?, ?, ?, ?)`,
        [h.id, h.vocabularyId, h.rating, h.reviewedAt, h.previousInterval, h.nextInterval],
      );
    }
    for (const a of data.audioAssets) {
      if (!sanitizeAudioLocalPath(a.localPath)) continue;
      await db.run(
        `INSERT INTO audio_assets (id, vocabulary_id, local_path, mime_type, duration_ms, source, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET vocabulary_id=excluded.vocabulary_id,
           local_path=excluded.local_path, mime_type=excluded.mime_type,
           duration_ms=excluded.duration_ms, source=excluded.source`,
        [a.id, a.vocabularyId, a.localPath, a.mimeType, a.durationMs, a.source, a.createdAt],
      );
    }
  });

  // Restore audio binaries referenced by the backup.
  for (const [entryName, bytes] of file.audioFiles) {
    const safe = sanitizeAudioLocalPath(entryName);
    if (!safe) continue;
    const dest = new File(Paths.document, ...safe.split('/'));
    dest.write(bytes);
  }
}

/** Share an exported file via the OS share sheet. */
export async function shareFile(uri: string, mimeType = 'application/zip'): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new BackupError('Sharing is not available on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType, dialogTitle: 'Export Kotoba backup' });
}

// ---------- JSON vocabulary export/import ----------

export interface JsonVocabularyExport {
  format: 'kotoba-vocabulary';
  version: number;
  exportedAt: number;
  decks: BackupData['decks'];
  vocabulary: BackupData['vocabulary'];
}

export async function exportVocabularyJson(db: Database): Promise<string> {
  const data = await exportAll(db);
  const payload: JsonVocabularyExport = {
    format: 'kotoba-vocabulary',
    version: 1,
    exportedAt: Date.now(),
    decks: data.decks,
    vocabulary: data.vocabulary.filter((v) => v.deletedAt === null),
  };
  const file = cacheFile(`kotoba-vocabulary-${Date.now()}.json`);
  file.write(JSON.stringify(payload, null, 2));
  return file.uri;
}

export async function pickAndParseVocabularyJson(): Promise<{
  decks: BackupData['decks'];
  vocabulary: BackupData['vocabulary'];
}> {
  const result = await DocumentPicker.getDocumentAsync({
    type: ['application/json', 'text/plain', '*/*'],
    copyToCacheDirectory: true,
  });
  if (result.canceled || !result.assets?.[0]) {
    throw new BackupError('No file selected');
  }
  const text = await new File(result.assets[0].uri).text();
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new BackupError('File is not valid JSON.');
  }
  const obj = raw as Record<string, unknown>;
  if (obj?.format !== 'kotoba-vocabulary') {
    throw new BackupError('Not a Kotoba vocabulary export file.');
  }
  const parsed = backupDataSchema.pick({ decks: true, vocabulary: true }).safeParse({
    decks: obj.decks ?? [],
    vocabulary: obj.vocabulary ?? [],
  });
  // fallback: validate arrays individually
  if (!parsed.success) {
    const decks = backupDataSchema.shape.decks.safeParse(obj.decks ?? []);
    const vocab = backupDataSchema.shape.vocabulary.safeParse(obj.vocabulary ?? []);
    if (!decks.success || !vocab.success) {
      throw new BackupError('Vocabulary export failed validation.');
    }
    return { decks: decks.data, vocabulary: vocab.data };
  }
  return { decks: parsed.data.decks, vocabulary: parsed.data.vocabulary };
}

export async function importVocabularyJson(
  db: Database,
  payload: { decks: BackupData['decks']; vocabulary: BackupData['vocabulary'] },
): Promise<void> {
  const file: BackupFile = {
    manifest: {
      format: 'kotoba-backup',
      formatVersion: BACKUP_FORMAT_VERSION,
      appVersion: BACKUP_APP_VERSION,
      exportedAt: Date.now(),
      includes: ['decks', 'vocabulary'],
    },
    data: {
      decks: payload.decks,
      vocabulary: payload.vocabulary,
      deckVocabulary: [],
      audioAssets: [],
      reviewProgress: [],
      reviewHistory: [],
      settings: {},
    },
    audioFiles: new Map(),
  };
  await importBackup(db, file, 'merge');
}
