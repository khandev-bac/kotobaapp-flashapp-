import { useCallback, useEffect, useState } from 'react';

import { useDatabase } from '@/src/hooks/useDatabase';
import {
  listDeckSummaries,
  type DeckSummary,
} from '@/src/database/repositories/decks.repository';

export function useDecks() {
  const db = useDatabase();
  const [decks, setDecks] = useState<DeckSummary[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      setDecks(await listDeckSummaries(db));
    } finally {
      setLoading(false);
    }
  }, [db]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { decks, loading, reload };
}
