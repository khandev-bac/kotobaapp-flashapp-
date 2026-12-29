import { describe, expect, it } from 'vitest';

import {
  initialReviewState,
  scheduleReview,
  type Sm2State,
} from '@/src/domain/spaced-repetition/sm2';
import { DAY_MS, MINUTE_MS } from '@/src/utils/time';

const NOW = 1_700_000_000_000;

describe('scheduleReview (SM-2)', () => {
  it('schedules a first Good review one day out', () => {
    const result = scheduleReview(initialReviewState(), 2, NOW);
    expect(result.repetitions).toBe(1);
    expect(result.intervalDays).toBe(1);
    expect(result.nextReviewAt).toBe(NOW + DAY_MS);
    expect(result.status).toBe('learning');
  });

  it('schedules second Good review six days out', () => {
    const state: Sm2State = { repetitions: 1, easinessFactor: 2.5, intervalDays: 1 };
    const result = scheduleReview(state, 2, NOW);
    expect(result.repetitions).toBe(2);
    expect(result.intervalDays).toBe(6);
    expect(result.nextReviewAt).toBe(NOW + 6 * DAY_MS);
  });

  it('multiplies interval by easiness factor after the second repetition', () => {
    const state: Sm2State = { repetitions: 2, easinessFactor: 2.5, intervalDays: 6 };
    const result = scheduleReview(state, 2, NOW);
    expect(result.intervalDays).toBe(15); // round(6 * 2.5)
  });

  it('resets progress and schedules a short relearn delay on Again', () => {
    const state: Sm2State = { repetitions: 5, easinessFactor: 2.5, intervalDays: 30 };
    const result = scheduleReview(state, 0, NOW);
    expect(result.repetitions).toBe(0);
    expect(result.intervalDays).toBe(0);
    expect(result.nextReviewAt).toBe(NOW + 10 * MINUTE_MS);
    expect(result.status).toBe('learning');
  });

  it('never produces a negative interval', () => {
    const state: Sm2State = { repetitions: 3, easinessFactor: 1.3, intervalDays: 2 };
    const result = scheduleReview(state, 1, NOW);
    expect(result.intervalDays).toBeGreaterThanOrEqual(1);
    expect(result.nextReviewAt).toBeGreaterThan(NOW);
  });

  it('clamps easiness factor at the 1.3 minimum', () => {
    const state: Sm2State = { repetitions: 4, easinessFactor: 1.3, intervalDays: 10 };
    const result = scheduleReview(state, 0, NOW);
    expect(result.easinessFactor).toBeGreaterThanOrEqual(1.3);
  });

  it('Easy grows intervals faster than Good', () => {
    const state: Sm2State = { repetitions: 3, easinessFactor: 2.5, intervalDays: 15 };
    const good = scheduleReview(state, 2, NOW);
    const easy = scheduleReview(state, 3, NOW);
    expect(easy.intervalDays).toBeGreaterThan(good.intervalDays);
    expect(easy.easinessFactor).toBeGreaterThan(good.easinessFactor);
  });

  it('marks long intervals as review status', () => {
    const state: Sm2State = { repetitions: 6, easinessFactor: 2.8, intervalDays: 60 };
    const result = scheduleReview(state, 3, NOW);
    expect(result.intervalDays).toBeGreaterThanOrEqual(21);
    expect(result.status).toBe('review');
  });

  it('is deterministic for identical inputs', () => {
    const state: Sm2State = { repetitions: 2, easinessFactor: 2.3, intervalDays: 8 };
    expect(scheduleReview(state, 2, NOW)).toEqual(scheduleReview(state, 2, NOW));
  });
});
