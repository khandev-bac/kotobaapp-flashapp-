import { useCallback, useEffect, useMemo, useState } from 'react';

import { useDatabase } from '@/src/hooks/useDatabase';
import {
  countDue,
  getDueCards,
  recordReview,
  type DueCard,
} from '@/src/database/repositories/review.repository';
import type { Rating } from '@/src/types/models';

function shuffle<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export interface StudySession {
  cards: DueCard[];
  index: number;
  flipped: boolean;
  finished: boolean;
  reviewedCount: number;
  loading: boolean;
  error: string | null;
  current: DueCard | null;
  progress: { current: number; total: number };
  flip: () => void;
  rate: (rating: Rating) => Promise<void>;
  goTo: (index: number) => void;
  next: () => void;
  previous: () => void;
  reshuffle: () => void;
  restart: () => Promise<void>;
}

/**
 * Manages a study session over the queue of due cards for a deck
 * (deckId undefined = all decks).
 */
export function useStudySession(deckId?: string, includeNew = true): StudySession {
  const db = useDatabase();
  const [queue, setQueue] = useState<DueCard[]>([]);
  const [order, setOrder] = useState<number[]>([]);
  const [position, setPosition] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [finished, setFinished] = useState(false);
  const [reviewedCount, setReviewedCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    setError(null);
    try {
      const cards = await getDueCards(db, { deckId, includeNew });
      setQueue(cards);
      setOrder(cards.map((_, i) => i));
      setPosition(0);
      setFlipped(false);
      setFinished(cards.length === 0);
      setReviewedCount(0);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Failed to load study cards');
    } finally {
      setLoading(false);
    }
  }, [db, deckId, includeNew]);

  useEffect(() => {
    void load();
  }, [load]);

  const current = useMemo(() => {
    if (order.length === 0) return null;
    return queue[order[Math.min(position, order.length - 1)]] ?? null;
  }, [queue, order, position]);

  const flip = useCallback(() => setFlipped((f) => !f), []);

  const goTo = useCallback(
    (index: number) => {
      setPosition(Math.max(0, Math.min(index, order.length - 1)));
      setFlipped(false);
    },
    [order.length],
  );

  const next = useCallback(() => goTo(position + 1), [goTo, position]);
  const previous = useCallback(() => goTo(position - 1), [goTo, position]);

  const rate = useCallback(
    async (rating: Rating) => {
      if (!db || !current || !flipped) return;
      await recordReview(db, current.vocabularyId, rating);
      setReviewedCount((c) => c + 1);
      setFlipped(false);
      if (position >= order.length - 1) {
        setFinished(true);
      } else {
        setPosition((p) => p + 1);
      }
    },
    [db, current, flipped, position, order.length],
  );

  const reshuffle = useCallback(() => {
    // Keep already-reviewed prefix order; shuffle remaining positions.
    setOrder((prev) => {
      const head = prev.slice(0, position);
      const tail = shuffle(prev.slice(position));
      return [...head, ...tail];
    });
    setPosition(0);
    setFlipped(false);
  }, [position]);

  return {
    cards: queue,
    index: position,
    flipped,
    finished,
    reviewedCount,
    loading,
    error,
    current,
    progress: { current: Math.min(position + 1, order.length), total: order.length },
    flip,
    rate,
    goTo,
    next,
    previous,
    reshuffle,
    restart: load,
  };
}

export function useDueCount(deckId?: string): { due: number; loading: boolean; reload: () => void } {
  const db = useDatabase();
  const [due, setDue] = useState(0);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      setDue(await countDue(db, { deckId, includeNew: true }));
    } finally {
      setLoading(false);
    }
  }, [db, deckId]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { due, loading, reload };
}
