import type { Rating, ReviewStatus } from '@/src/types/models';

export interface Sm2State {
  repetitions: number;
  easinessFactor: number;
  intervalDays: number;
}

export interface Sm2Schedule {
  repetitions: number;
  easinessFactor: number;
  intervalDays: number;
  nextReviewAt: number;
  lastReviewedAt: number;
  status: ReviewStatus;
}

const DAY_MS = 24 * 60 * 60 * 1000;
const RELEARN_DELAY_MS = 10 * 60 * 1000;
const MIN_EASINESS = 1.3;

/** SM-2 quality mapping for our 4-button rating scale. */
function qualityForRating(rating: Rating): number {
  switch (rating) {
    case 0:
      return 1; // Again
    case 1:
      return 3; // Hard
    case 2:
      return 4; // Good
    case 3:
      return 5; // Easy
  }
}

/**
 * Pure SM-2 scheduling. All timestamps are Unix milliseconds.
 * `now` is injected so tests are deterministic.
 */
export function scheduleReview(
  state: Sm2State,
  rating: Rating,
  now: number,
): Sm2Schedule {
  const q = qualityForRating(rating);

  let easinessFactor =
    state.easinessFactor +
    (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02));
  easinessFactor = Math.max(MIN_EASINESS, easinessFactor);

  if (rating === 0) {
    // Failed recall: drop back to learning, review again soon.
    return {
      repetitions: 0,
      easinessFactor,
      intervalDays: 0,
      nextReviewAt: now + RELEARN_DELAY_MS,
      lastReviewedAt: now,
      status: 'learning',
    };
  }

  const repetitions = state.repetitions + 1;
  let intervalDays: number;
  if (repetitions === 1) {
    intervalDays = 1;
  } else if (repetitions === 2) {
    intervalDays = 6;
  } else {
    intervalDays = Math.max(1, Math.round(state.intervalDays * easinessFactor));
  }

  return {
    repetitions,
    easinessFactor,
    intervalDays,
    nextReviewAt: now + intervalDays * DAY_MS,
    lastReviewedAt: now,
    status: intervalDays >= 21 ? 'review' : 'learning',
  };
}

export function initialReviewState(): Sm2State {
  return { repetitions: 0, easinessFactor: 2.5, intervalDays: 0 };
}
