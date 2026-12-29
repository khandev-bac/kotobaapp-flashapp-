import { useCallback, useEffect, useRef, useState } from 'react';

import { useDatabase } from '@/src/hooks/useDatabase';
import {
  countVocabulary,
  listVocabulary,
  type VocabularyListOptions,
} from '@/src/database/repositories/vocabulary.repository';
import type { Vocabulary } from '@/src/types/models';

const PAGE_SIZE = 50;

export function useVocabularyList(options: Omit<VocabularyListOptions, 'limit' | 'offset'> = {}) {
  const db = useDatabase();
  const [items, setItems] = useState<Vocabulary[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const offsetRef = useRef(0);
  const optionsKey = JSON.stringify(options);

  const reload = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    setError(null);
    try {
      const opts = JSON.parse(optionsKey) as typeof options;
      const [page, count] = await Promise.all([
        listVocabulary(db, { ...opts, limit: PAGE_SIZE, offset: 0 }),
        countVocabulary(db, opts),
      ]);
      setItems(page);
      setTotal(count);
      offsetRef.current = page.length;
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load vocabulary');
    } finally {
      setLoading(false);
    }
  }, [db, optionsKey]);

  useEffect(() => {
    void reload();
  }, [reload]);

  const loadMore = useCallback(async () => {
    if (!db || loadingMore || loading || items.length >= total) return;
    setLoadingMore(true);
    try {
      const opts = JSON.parse(optionsKey) as typeof options;
      const page = await listVocabulary(db, {
        ...opts,
        limit: PAGE_SIZE,
        offset: offsetRef.current,
      });
      setItems((prev) => [...prev, ...page]);
      offsetRef.current += page.length;
    } catch {
      // ignore; user can retry by scrolling again
    } finally {
      setLoadingMore(false);
    }
  }, [db, items.length, total, loading, loadingMore, optionsKey]);

  return { items, total, loading, loadingMore, error, reload, loadMore };
}

/** Debounced search string hook. */
export function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}
