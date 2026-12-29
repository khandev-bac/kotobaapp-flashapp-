import { z } from 'zod';

import {
  JLPT_LEVELS,
  PARTS_OF_SPEECH,
  REVIEW_RATINGS,
} from '@/src/types/models';

const optionalText = z.string().trim().max(2000).nullish();

export const vocabularyInputSchema = z.object({
  japanese: z.string().trim().min(1, 'Japanese word is required').max(200),
  hiragana: optionalText,
  katakana: optionalText,
  romaji: optionalText,
  meaning: z.string().trim().min(1, 'English meaning is required').max(2000),
  partOfSpeech: z.enum(PARTS_OF_SPEECH).nullish(),
  jlptLevel: z.enum(JLPT_LEVELS).nullish(),
  exampleJapanese: optionalText,
  exampleEnglish: optionalText,
  notes: optionalText,
  tags: optionalText,
});

export type VocabularyInput = z.infer<typeof vocabularyInputSchema>;

export const deckInputSchema = z.object({
  name: z.string().trim().min(1, 'Deck name is required').max(120),
  description: optionalText,
  jlptLevel: z.enum(JLPT_LEVELS).nullish(),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/, 'Color must be a hex value like #RRGGBB')
    .nullish(),
});

export type DeckInput = z.infer<typeof deckInputSchema>;

export const ratingSchema = z.union([
  z.literal(REVIEW_RATINGS.AGAIN),
  z.literal(REVIEW_RATINGS.HARD),
  z.literal(REVIEW_RATINGS.GOOD),
  z.literal(REVIEW_RATINGS.EASY),
]);

export const userSettingsSchema = z.object({
  theme: z.enum(['auto', 'light', 'dark']),
  defaultJlptLevel: z.enum(JLPT_LEVELS).nullable(),
  dailyStudyGoal: z.number().int().min(1).max(1000),
  ttsRate: z.number().min(0.1).max(2),
  showRomaji: z.boolean(),
  autoPlayAudio: z.boolean(),
  ttsVoiceId: z.string().nullable(),
});
