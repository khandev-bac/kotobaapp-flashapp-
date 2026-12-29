import type { Database } from '@/src/database/types';
import { DAY_MS, startOfDayMs } from '@/src/utils/time';

export interface DashboardStats {
  totalWords: number;
  wordsLearned: number;
  wordsLearning: number;
  dueToday: number;
  reviewedToday: number;
  newToday: number;
  streakDays: number;
  dailyGoal: number;
  weeklyActivity: number[]; // reviews per day, oldest -> today (7 entries)
}

export async function getDashboardStats(
  db: Database,
  dailyGoal: number,
): Promise<DashboardStats> {
  const now = Date.now();
  const todayStart = startOfDayMs(now);

  const total = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM vocabulary WHERE deleted_at IS NULL`,
  );
  const learned = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM review_progress rp
     JOIN vocabulary v ON v.id = rp.vocabulary_id
     WHERE v.deleted_at IS NULL AND rp.repetitions > 0`,
  );
  const learning = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM review_progress rp
     JOIN vocabulary v ON v.id = rp.vocabulary_id
     WHERE v.deleted_at IS NULL AND rp.status = 'learning'`,
  );
  const due = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM review_progress rp
     JOIN vocabulary v ON v.id = rp.vocabulary_id
     WHERE v.deleted_at IS NULL AND rp.next_review_at <= ?`,
    [now],
  );
  const reviewedToday = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM review_history WHERE reviewed_at >= ?`,
    [todayStart],
  );
  const newToday = await db.first<{ count: number }>(
    `SELECT COUNT(*) AS count FROM vocabulary WHERE deleted_at IS NULL AND created_at >= ?`,
    [todayStart],
  );

  // Reviews per day for the last 7 days. Day buckets use local time, so we
  // aggregate timestamps in JS rather than SQL.
  const weekStart = todayStart - 6 * DAY_MS;
  const recent = await db.all<{ reviewed_at: number }>(
    `SELECT reviewed_at FROM review_history WHERE reviewed_at >= ?`,
    [weekStart - 370 * DAY_MS], // also feeds the streak computation below
  );
  const dayCounts = new Map<number, number>();
  for (const row of recent) {
    const day = startOfDayMs(row.reviewed_at);
    dayCounts.set(day, (dayCounts.get(day) ?? 0) + 1);
  }
  const weeklyActivity: number[] = [];
  for (let i = 6; i >= 0; i--) {
    weeklyActivity.push(dayCounts.get(todayStart - i * DAY_MS) ?? 0);
  }

  const streakDays = computeStreakFromDays(dayCounts, todayStart);

  return {
    totalWords: total?.count ?? 0,
    wordsLearned: learned?.count ?? 0,
    wordsLearning: learning?.count ?? 0,
    dueToday: due?.count ?? 0,
    reviewedToday: reviewedToday?.count ?? 0,
    newToday: newToday?.count ?? 0,
    streakDays,
    dailyGoal,
    weeklyActivity,
  };
}

function computeStreakFromDays(
  dayCounts: Map<number, number>,
  todayStart: number,
): number {
  // A streak counts consecutive days (ending today or yesterday) with >=1 review.
  const days = new Set(dayCounts.keys());
  let streak = 0;
  let cursor = days.has(todayStart) ? todayStart : todayStart - DAY_MS;
  while (days.has(cursor)) {
    streak += 1;
    cursor -= DAY_MS;
  }
  return streak;
}

export interface RatingDistribution {
  again: number;
  hard: number;
  good: number;
  easy: number;
  total: number;
}

export async function getRatingDistribution(db: Database): Promise<RatingDistribution> {
  const rows = await db.all<{ rating: number; count: number }>(
    `SELECT rating, COUNT(*) AS count FROM review_history GROUP BY rating`,
  );
  const dist: RatingDistribution = { again: 0, hard: 0, good: 0, easy: 0, total: 0 };
  for (const row of rows) {
    if (row.rating === 0) dist.again = row.count;
    else if (row.rating === 1) dist.hard = row.count;
    else if (row.rating === 2) dist.good = row.count;
    else if (row.rating === 3) dist.easy = row.count;
    dist.total += row.count;
  }
  return dist;
}

export interface StatusBreakdown {
  newWords: number;
  learning: number;
  review: number;
}

export async function getStatusBreakdown(db: Database): Promise<StatusBreakdown> {
  const rows = await db.all<{ status: string; count: number }>(
    `SELECT rp.status, COUNT(*) AS count
     FROM review_progress rp JOIN vocabulary v ON v.id = rp.vocabulary_id
     WHERE v.deleted_at IS NULL GROUP BY rp.status`,
  );
  const breakdown: StatusBreakdown = { newWords: 0, learning: 0, review: 0 };
  for (const row of rows) {
    if (row.status === 'new') breakdown.newWords = row.count;
    else if (row.status === 'learning') breakdown.learning = row.count;
    else if (row.status === 'review') breakdown.review = row.count;
  }
  return breakdown;
}
