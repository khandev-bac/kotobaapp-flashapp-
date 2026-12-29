import * as SQLite from 'expo-sqlite';

import { runMigrations } from '@/src/database/migrations';
import type { BindValue, Database } from '@/src/database/types';

const DB_NAME = 'kotoba.db';

let sqliteDb: SQLite.SQLiteDatabase | null = null;
let databasePromise: Promise<Database> | null = null;

class ExpoSqliteDatabase implements Database {
  constructor(private readonly db: SQLite.SQLiteDatabase) {}

  async exec(sql: string): Promise<void> {
    await this.db.execAsync(sql);
  }

  async run(sql: string, params: BindValue[] = []): Promise<void> {
    await this.db.runAsync(sql, params);
  }

  async all<T>(sql: string, params: BindValue[] = []): Promise<T[]> {
    return (await this.db.getAllAsync<T>(sql, params)) as T[];
  }

  async first<T>(sql: string, params: BindValue[] = []): Promise<T | null> {
    return (await this.db.getFirstAsync<T>(sql, params)) ?? null;
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    await this.db.execAsync('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      await this.db.execAsync('COMMIT');
      return result;
    } catch (error) {
      await this.db.execAsync('ROLLBACK').catch(() => undefined);
      throw error;
    }
  }

  async close(): Promise<void> {
    await this.db.closeAsync();
  }
}

/** Returns the app database, running migrations on first open. */
export function getDatabase(): Promise<Database> {
  if (!databasePromise) {
    databasePromise = (async () => {
      sqliteDb = await SQLite.openDatabaseAsync(DB_NAME);
      await sqliteDb.execAsync('PRAGMA foreign_keys = ON');
      const db = new ExpoSqliteDatabase(sqliteDb);
      await runMigrations(db);
      return db;
    })().catch((error) => {
      databasePromise = null;
      throw error;
    });
  }
  return databasePromise;
}

/** Test/dev helper: drop the cached connection. */
export function resetDatabaseForTests(): void {
  databasePromise = null;
  sqliteDb = null;
}
