import type { Database } from '@/src/database/types';

export async function getSetting(
  db: Database,
  key: string,
): Promise<string | null> {
  const row = await db.first<{ value: string }>(
    `SELECT value FROM user_settings WHERE key = ?`,
    [key],
  );
  return row?.value ?? null;
}

export async function setSetting(
  db: Database,
  key: string,
  value: string,
): Promise<void> {
  await db.run(
    `INSERT INTO user_settings (key, value, updated_at) VALUES (?, ?, ?)
     ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
    [key, value, Date.now()],
  );
}

export async function getAllSettings(db: Database): Promise<Record<string, string>> {
  const rows = await db.all<{ key: string; value: string }>(
    `SELECT key, value FROM user_settings`,
  );
  return Object.fromEntries(rows.map((r) => [r.key, r.value]));
}

export async function deleteSetting(db: Database, key: string): Promise<void> {
  await db.run(`DELETE FROM user_settings WHERE key = ?`, [key]);
}
