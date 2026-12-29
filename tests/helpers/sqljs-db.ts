import initSqlJs, { type Database as SqlJsDatabase } from 'sql.js';

import { runMigrations } from '@/src/database/migrations';
import type { BindValue, Database } from '@/src/database/types';

class SqlJsWrapper implements Database {
  constructor(private readonly sqlite: SqlJsDatabase) {}

  async exec(sql: string): Promise<void> {
    this.sqlite.exec(sql);
  }

  async run(sql: string, params: BindValue[] = []): Promise<void> {
    const stmt = this.sqlite.prepare(sql);
    try {
      stmt.bind(params as never[]);
      stmt.step();
    } finally {
      stmt.free();
    }
  }

  async all<T>(sql: string, params: BindValue[] = []): Promise<T[]> {
    const stmt = this.sqlite.prepare(sql);
    try {
      stmt.bind(params as never[]);
      const rows: T[] = [];
      while (stmt.step()) {
        rows.push(stmt.getAsObject() as T);
      }
      return rows;
    } finally {
      stmt.free();
    }
  }

  async first<T>(sql: string, params: BindValue[] = []): Promise<T | null> {
    const rows = await this.all<T>(sql, params);
    return rows[0] ?? null;
  }

  async transaction<T>(fn: () => Promise<T>): Promise<T> {
    this.sqlite.exec('BEGIN IMMEDIATE');
    try {
      const result = await fn();
      this.sqlite.exec('COMMIT');
      return result;
    } catch (error) {
      this.sqlite.exec('ROLLBACK');
      throw error;
    }
  }

  async close(): Promise<void> {
    this.sqlite.close();
  }
}

export async function createTestDatabase(): Promise<Database> {
  const SQL = await initSqlJs();
  const sqlite = new SQL.Database();
  const db = new SqlJsWrapper(sqlite);
  await runMigrations(db);
  return db;
}
