export const DAY_MS = 24 * 60 * 60 * 1000;
export const MINUTE_MS = 60 * 1000;

export function nowMs(): number {
  return Date.now();
}

export function startOfDayMs(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

export function isSameDay(a: number, b: number): boolean {
  return startOfDayMs(a) === startOfDayMs(b);
}

export function formatRelativeDays(nextReviewAt: number, now = nowMs()): string {
  const diff = nextReviewAt - now;
  if (diff <= 0) return 'Due now';
  const days = Math.ceil(diff / DAY_MS);
  if (days === 1) return 'Tomorrow';
  return `In ${days} days`;
}
