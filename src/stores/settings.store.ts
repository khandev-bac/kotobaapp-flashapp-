import { create } from 'zustand';

import type { Database } from '@/src/database/types';
import { loadSettings, saveSettings } from '@/src/services/settings.service';
import { DEFAULT_SETTINGS, type UserSettings } from '@/src/types/models';

interface SettingsState extends UserSettings {
  loaded: boolean;
  hydrate: (db: Database) => Promise<void>;
  update: (patch: Partial<UserSettings>, db?: Database | null) => Promise<void>;
}

export const useSettingsStore = create<SettingsState>((set, get) => ({
  ...DEFAULT_SETTINGS,
  loaded: false,

  hydrate: async (db) => {
    const settings = await loadSettings(db);
    set({ ...settings, loaded: true });
  },

  update: async (patch, db) => {
    const next = { ...get(), ...patch };
    set(next);
    if (db) {
      const { loaded: _loaded, hydrate: _h, update: _u, ...persistable } = next;
      await saveSettings(db, persistable);
    }
  },
}));
