export type BindValue = string | number | null | boolean | Uint8Array;

/**
 * Minimal async database abstraction so repositories can be tested
 * against any SQLite implementation (expo-sqlite in the app, sql.js in tests).
 */
export interface Database {
  exec(sql: string): Promise<void>;
  run(sql: string, params?: BindValue[]): Promise<void>;
  all<T>(sql: string, params?: BindValue[]): Promise<T[]>;
  first<T>(sql: string, params?: BindValue[]): Promise<T | null>;
  transaction<T>(fn: () => Promise<T>): Promise<T>;
  close(): Promise<void>;
}
