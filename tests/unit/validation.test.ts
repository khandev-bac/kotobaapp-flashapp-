import { describe, expect, it } from 'vitest';

import {
  deckInputSchema,
  ratingSchema,
  userSettingsSchema,
  vocabularyInputSchema,
} from '@/src/domain/services/validation';
import { DEFAULT_SETTINGS } from '@/src/types/models';

describe('vocabularyInputSchema', () => {
  it('requires japanese and meaning', () => {
    expect(vocabularyInputSchema.safeParse({}).success).toBe(false);
    expect(vocabularyInputSchema.safeParse({ japanese: '食べる' }).success).toBe(false);
    expect(
      vocabularyInputSchema.safeParse({ japanese: '食べる', meaning: 'to eat' }).success,
    ).toBe(true);
  });

  it('rejects empty strings', () => {
    const result = vocabularyInputSchema.safeParse({ japanese: '   ', meaning: 'x' });
    expect(result.success).toBe(false);
  });

  it('accepts optional fields; repositories normalize empty strings to null', () => {
    const result = vocabularyInputSchema.safeParse({
      japanese: '食べる',
      meaning: 'to eat',
      hiragana: '',
      jlptLevel: 'N5',
      partOfSpeech: 'verb',
    });
    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.jlptLevel).toBe('N5');
      expect(result.data.partOfSpeech).toBe('verb');
    }
  });

  it('rejects invalid JLPT level', () => {
    const result = vocabularyInputSchema.safeParse({
      japanese: 'x',
      meaning: 'y',
      jlptLevel: 'N6',
    });
    expect(result.success).toBe(false);
  });
});

describe('deckInputSchema', () => {
  it('requires a name', () => {
    expect(deckInputSchema.safeParse({}).success).toBe(false);
    expect(deckInputSchema.safeParse({ name: 'Food' }).success).toBe(true);
  });

  it('validates hex colors', () => {
    expect(deckInputSchema.safeParse({ name: 'x', color: '#FF0000' }).success).toBe(true);
    expect(deckInputSchema.safeParse({ name: 'x', color: 'red' }).success).toBe(false);
  });
});

describe('ratingSchema', () => {
  it('accepts only 0-3', () => {
    for (const r of [0, 1, 2, 3]) expect(ratingSchema.safeParse(r).success).toBe(true);
    for (const r of [-1, 4, 2.5]) expect(ratingSchema.safeParse(r).success).toBe(false);
  });
});

describe('userSettingsSchema', () => {
  it('accepts defaults and rejects bad goal', () => {
    expect(userSettingsSchema.safeParse(DEFAULT_SETTINGS).success).toBe(true);
    expect(
      userSettingsSchema.safeParse({ ...DEFAULT_SETTINGS, dailyStudyGoal: 0 }).success,
    ).toBe(false);
  });
});
