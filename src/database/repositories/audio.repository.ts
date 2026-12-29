import type { Database } from '@/src/database/types';
import type { AudioAsset, AudioSource } from '@/src/types/models';
import { uuid } from '@/src/utils/id';
import { nowMs } from '@/src/utils/time';

interface AudioRow {
  id: string;
  vocabulary_id: string;
  local_path: string;
  mime_type: string | null;
  duration_ms: number | null;
  source: string;
  created_at: number;
}

function rowToAsset(row: AudioRow): AudioAsset {
  return {
    id: row.id,
    vocabularyId: row.vocabulary_id,
    localPath: row.local_path,
    mimeType: row.mime_type,
    durationMs: row.duration_ms,
    source: row.source as AudioSource,
    createdAt: row.created_at,
  };
}

export async function attachAudio(
  db: Database,
  input: {
    vocabularyId: string;
    localPath: string;
    mimeType?: string | null;
    durationMs?: number | null;
    source: AudioSource;
  },
): Promise<AudioAsset> {
  const id = uuid();
  const now = nowMs();
  await db.run(
    `INSERT INTO audio_assets (id, vocabulary_id, local_path, mime_type, duration_ms, source, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?)`,
    [
      id,
      input.vocabularyId,
      input.localPath,
      input.mimeType ?? null,
      input.durationMs ?? null,
      input.source,
      now,
    ],
  );
  const asset = await getAudioAsset(db, id);
  if (!asset) throw new Error('Failed to attach audio');
  return asset;
}

export async function getAudioAsset(
  db: Database,
  id: string,
): Promise<AudioAsset | null> {
  const row = await db.first<AudioRow>(
    `SELECT id, vocabulary_id, local_path, mime_type, duration_ms, source, created_at
     FROM audio_assets WHERE id = ?`,
    [id],
  );
  return row ? rowToAsset(row) : null;
}

export async function listAudioForVocabulary(
  db: Database,
  vocabularyId: string,
): Promise<AudioAsset[]> {
  const rows = await db.all<AudioRow>(
    `SELECT id, vocabulary_id, local_path, mime_type, duration_ms, source, created_at
     FROM audio_assets WHERE vocabulary_id = ? ORDER BY created_at DESC`,
    [vocabularyId],
  );
  return rows.map(rowToAsset);
}

export async function deleteAudioAsset(db: Database, id: string): Promise<void> {
  await db.run(`DELETE FROM audio_assets WHERE id = ?`, [id]);
}

export async function listAllAudioAssets(db: Database): Promise<AudioAsset[]> {
  const rows = await db.all<AudioRow>(
    `SELECT id, vocabulary_id, local_path, mime_type, duration_ms, source, created_at
     FROM audio_assets ORDER BY created_at ASC`,
  );
  return rows.map(rowToAsset);
}
