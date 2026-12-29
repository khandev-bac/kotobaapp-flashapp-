import { useCallback, useEffect, useState } from 'react';

import { useDatabase } from '@/src/hooks/useDatabase';
import {
  getDashboardStats,
  getRatingDistribution,
  getStatusBreakdown,
  type DashboardStats,
  type RatingDistribution,
  type StatusBreakdown,
} from '@/src/database/repositories/stats.repository';
import { getRecentVocabulary } from '@/src/database/repositories/vocabulary.repository';
import { useSettingsStore } from '@/src/stores/settings.store';
import type { Vocabulary } from '@/src/types/models';

export interface DashboardData {
  stats: DashboardStats | null;
  distribution: RatingDistribution | null;
  breakdown: StatusBreakdown | null;
  recent: Vocabulary[];
  loading: boolean;
  reload: () => void;
}

export function useDashboard(): DashboardData {
  const db = useDatabase();
  const dailyGoal = useSettingsStore((s) => s.dailyStudyGoal);
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [distribution, setDistribution] = useState<RatingDistribution | null>(null);
  const [breakdown, setBreakdown] = useState<StatusBreakdown | null>(null);
  const [recent, setRecent] = useState<Vocabulary[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    try {
      const [s, d, b, r] = await Promise.all([
        getDashboardStats(db, dailyGoal),
        getRatingDistribution(db),
        getStatusBreakdown(db),
        getRecentVocabulary(db, 5),
      ]);
      setStats(s);
      setDistribution(d);
      setBreakdown(b);
      setRecent(r);
    } finally {
      setLoading(false);
    }
  }, [db, dailyGoal]);

  useEffect(() => {
    void reload();
  }, [reload]);

  return { stats, distribution, breakdown, recent, loading, reload };
}
