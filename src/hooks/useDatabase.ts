import { useEffect, useState } from 'react';

import { getDatabase } from '@/src/database/client';
import type { Database } from '@/src/database/types';

let dbInstance: Database | null = null;

/** React hook returning the initialized database (null while opening). */
export function useDatabase(): Database | null {
  const [db, setDb] = useState<Database | null>(dbInstance);

  useEffect(() => {
    if (dbInstance) {
      setDb(dbInstance);
      return;
    }
    let cancelled = false;
    getDatabase()
      .then((database) => {
        dbInstance = database;
        if (!cancelled) setDb(database);
      })
      .catch(() => {
        if (!cancelled) setDb(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return db;
}
