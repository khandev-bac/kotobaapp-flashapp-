import { describe, expect, it } from 'vitest';

import {
  backupDataSchema,
  sanitizeArchivePath,
  sanitizeAudioLocalPath,
} from '@/src/domain/services/backup-schema';

const emptyData = {
  decks: [],
  vocabulary: [],
  deckVocabulary: [],
  audioAssets: [],
  reviewProgress: [],
  reviewHistory: [],
  settings: {},
};

describe('sanitizeArchivePath', () => {
  it('accepts normal relative paths', () => {
    expect(sanitizeArchivePath('audio/abc.m4a')).toBe('audio/abc.m4a');
    expect(sanitizeArchivePath('data.json')).toBe('data.json');
  });

  it('rejects traversal and absolute paths', () => {
    expect(sanitizeArchivePath('../etc/passwd')).toBeNull();
    expect(sanitizeArchivePath('audio/../../x')).toBeNull();
    expect(sanitizeArchivePath('/etc/passwd')).toBeNull();
    expect(sanitizeArchivePath('C:\\Windows\\x')).toBeNull();
    expect(sanitizeArchivePath('')).toBeNull();
  });
});

describe('sanitizeAudioLocalPath', () => {
  it('accepts flat audio filenames', () => {
    expect(sanitizeAudioLocalPath('audio/abc-123.m4a')).toBe('audio/abc-123.m4a');
  });

  it('rejects nested or weird paths', () => {
    expect(sanitizeAudioLocalPath('audio/sub/dir.m4a')).toBeNull();
    expect(sanitizeAudioLocalPath('other/abc.m4a')).toBeNull();
    expect(sanitizeAudioLocalPath('audio/../x.m4a')).toBeNull();
  });
});

describe('backupDataSchema', () => {
  it('accepts empty data', () => {
    expect(backupDataSchema.safeParse(emptyData).success).toBe(true);
  });

  it('rejects malformed records', () => {
    const bad = {
      ...emptyData,
      vocabulary: [{ id: 'x', japanese: '食べる' }], // missing meaning etc.
    };
    expect(backupDataSchema.safeParse(bad).success).toBe(false);
  });

  it('accepts a full valid record set', () => {
    const data = {
      ...emptyData,
      decks: [
        {
          id: 'd1',
          name: 'N5',
          description: null,
          jlptLevel: 'N5',
          color: '#123456',
          createdAt: 1,
          updatedAt: 2,
        },
      ],
      vocabulary: [
        {
          id: 'v1',
          japanese: '食べる',
          hiragana: 'たべる',
          katakana: null,
          romaji: 'taberu',
          meaning: 'to eat',
          partOfSpeech: 'verb',
          jlptLevel: 'N5',
          exampleJapanese: 'パンを食べます。',
          exampleEnglish: 'I eat bread.',
          notes: null,
          tags: 'food',
          createdAt: 1,
          updatedAt: 1,
          deletedAt: null,
        },
      ],
      deckVocabulary: [{ deckId: 'd1', vocabularyId: 'v1', position: 0, createdAt: 1 }],
      audioAssets: [
        {
          id: 'a1',
          vocabularyId: 'v1',
          localPath: 'audio/a1.m4a',
          mimeType: 'audio/mp4',
          durationMs: 1000,
          source: 'recorded',
          createdAt: 1,
        },
      ],
      reviewProgress: [
        {
          vocabularyId: 'v1',
          repetitions: 2,
          easinessFactor: 2.5,
          intervalDays: 6,
          nextReviewAt: 9999999999999,
          lastReviewedAt: 1,
          status: 'learning',
        },
      ],
      reviewHistory: [
        {
          id: 'h1',
          vocabularyId: 'v1',
          rating: 2,
          reviewedAt: 1,
          previousInterval: 0,
          nextInterval: 1,
        },
      ],
      settings: { theme: 'dark' },
    };
    expect(backupDataSchema.safeParse(data).success).toBe(true);
  });
});
