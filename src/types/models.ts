export const JLPT_LEVELS = ['N5', 'N4', 'N3', 'N2', 'N1'] as const;
export type JlptLevel = (typeof JLPT_LEVELS)[number];

export const PARTS_OF_SPEECH = [
  'noun',
  'verb',
  'adjective',
  'adverb',
  'particle',
  'pronoun',
  'expression',
  'counter',
  'conjunction',
  'interjection',
  'other',
] as const;
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number];

export const REVIEW_RATINGS = {
  AGAIN: 0,
  HARD: 1,
  GOOD: 2,
  EASY: 3,
} as const;
export type Rating = (typeof REVIEW_RATINGS)[keyof typeof REVIEW_RATINGS];

export const REVIEW_STATUSES = ['new', 'learning', 'review'] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const AUDIO_SOURCES = ['imported', 'recorded'] as const;
export type AudioSource = (typeof AUDIO_SOURCES)[number];

export interface Vocabulary {
  id: string;
  japanese: string;
  hiragana: string | null;
  katakana: string | null;
  romaji: string | null;
  meaning: string;
  partOfSpeech: PartOfSpeech | null;
  jlptLevel: JlptLevel | null;
  exampleJapanese: string | null;
  exampleEnglish: string | null;
  notes: string | null;
  tags: string | null;
  createdAt: number;
  updatedAt: number;
  deletedAt: number | null;
}

export interface NewVocabulary {
  japanese: string;
  hiragana?: string | null;
  katakana?: string | null;
  romaji?: string | null;
  meaning: string;
  partOfSpeech?: PartOfSpeech | null;
  jlptLevel?: JlptLevel | null;
  exampleJapanese?: string | null;
  exampleEnglish?: string | null;
  notes?: string | null;
  tags?: string | null;
}

export type VocabularyUpdate = Partial<NewVocabulary>;

export interface Deck {
  id: string;
  name: string;
  description: string | null;
  jlptLevel: JlptLevel | null;
  color: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface NewDeck {
  name: string;
  description?: string | null;
  jlptLevel?: JlptLevel | null;
  color?: string | null;
}

export interface DeckVocabulary {
  deckId: string;
  vocabularyId: string;
  position: number;
  createdAt: number;
}

export interface AudioAsset {
  id: string;
  vocabularyId: string;
  /** Path relative to the app document directory, e.g. "audio/<id>.m4a". */
  localPath: string;
  mimeType: string | null;
  durationMs: number | null;
  source: AudioSource;
  createdAt: number;
}

export interface ReviewProgress {
  vocabularyId: string;
  repetitions: number;
  easinessFactor: number;
  intervalDays: number;
  nextReviewAt: number;
  lastReviewedAt: number | null;
  status: ReviewStatus;
}

export interface ReviewHistoryRecord {
  id: string;
  vocabularyId: string;
  rating: Rating;
  reviewedAt: number;
  previousInterval: number;
  nextInterval: number;
}

export interface UserSettings {
  theme: 'auto' | 'light' | 'dark';
  defaultJlptLevel: JlptLevel | null;
  dailyStudyGoal: number;
  ttsRate: number;
  showRomaji: boolean;
  autoPlayAudio: boolean;
  ttsVoiceId: string | null;
}

export const DEFAULT_SETTINGS: UserSettings = {
  theme: 'auto',
  defaultJlptLevel: null,
  dailyStudyGoal: 20,
  ttsRate: 1,
  showRomaji: true,
  autoPlayAudio: false,
  ttsVoiceId: null,
};
