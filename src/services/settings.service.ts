import type { Database } from '@/src/database/types';
import { DEFAULT_SETTINGS, type UserSettings } from '@/src/types/models';
import { userSettingsSchema } from '@/src/domain/services/validation';
import { getAllSettings, setSetting } from '@/src/database/repositories/settings.repository';

const SETTINGS_KEY = 'user_settings';

export async function loadSettings(db: Database): Promise<UserSettings> {
  const raw = await getAllSettings(db);
  if (!raw[SETTINGS_KEY]) return { ...DEFAULT_SETTINGS };
  try {
    const parsed = JSON.parse(raw[SETTINGS_KEY]);
    const result = userSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...parsed });
    return result.success ? result.data : { ...DEFAULT_SETTINGS };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export async function saveSettings(
  db: Database,
  settings: UserSettings,
): Promise<void> {
  await setSetting(db, SETTINGS_KEY, JSON.stringify(settings));
}
