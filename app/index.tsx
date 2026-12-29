import { useCallback, useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pencil, Plus, Shuffle } from 'lucide-react-native';

import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { SwipeCard } from '@/src/components/cards/SwipeCard';
import { useDatabase } from '@/src/hooks/useDatabase';
import { listAllAudioAssets } from '@/src/database/repositories/audio.repository';
import { listVocabulary } from '@/src/database/repositories/vocabulary.repository';
import { audioService } from '@/src/services/audio.service';
import { useTheme } from '@/src/theme';
import type { Vocabulary } from '@/src/types/models';

const VISIBLE_DEPTH = 3;

const HIRAGANA =
  'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん';
const KATAKANA =
  'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン';

export default function CardDeckScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const db = useDatabase();
  const [words, setWords] = useState<Vocabulary[]>([]);
  const [audioMap, setAudioMap] = useState<Map<string, string>>(new Map());
  const [index, setIndex] = useState(0);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    const [vocab, audio] = await Promise.all([
      listVocabulary(db, { sort: 'japanese' }),
      listAllAudioAssets(db),
    ]);
    setWords(vocab);
    // Most recent audio per word wins.
    const map = new Map<string, string>();
    for (const a of audio) {
      map.set(a.vocabularyId, a.localPath);
    }
    setAudioMap(map);
    setIndex(0);
    setLoading(false);
  }, [db]);

  // Reload whenever the screen regains focus (e.g. after add/edit).
  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  useEffect(() => {
    return () => {
      void audioService.stopAll();
    };
  }, []);

  const handleSwiped = useCallback(() => {
    setIndex((i) => i + 1);
  }, []);

  const restart = useCallback(() => {
    setIndex(0);
  }, []);

  const shuffle = useCallback(() => {
    setWords((prev) => {
      const copy = [...prev];
      for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
      }
      return copy;
    });
    setIndex(0);
  }, []);

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <Loading label="Loading your cards…" />
      </View>
    );
  }

  const remaining = words.length - index;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={[styles.title, { color: colors.text }]}>Kotoba</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={shuffle}
            accessibilityLabel="Shuffle cards"
            style={styles.iconBtn}
            hitSlop={8}
          >
            <Shuffle size={20} color={colors.text} />
          </Pressable>
          <Pressable
            onPress={() => router.push('/vocabulary/add')}
            accessibilityLabel="Add word"
            style={[styles.iconBtn, styles.addBtn, { backgroundColor: colors.accent }]}
            hitSlop={8}
          >
            <Plus size={20} color={colors.accentText} />
          </Pressable>
        </View>
      </View>

      {/* Kana reference strip */}
      <View style={[styles.kanaBar, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text style={[styles.kanaRow, { color: colors.textSecondary }]}>{HIRAGANA}</Text>
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <Text style={[styles.kanaRow, { color: colors.textMuted }]}>{KATAKANA}</Text>
        </ScrollView>
      </View>

      {/* Card stack */}
      <View style={styles.deckArea}>
        {remaining <= 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title={words.length === 0 ? 'No cards yet' : 'All caught up!'}
              message={
                words.length === 0
                  ? 'Tap + to create your first flashcard.'
                  : 'You\'ve seen every word. Shuffle to go through them again.'
              }
            />
            {words.length > 0 ? (
              <Pressable onPress={restart} accessibilityRole="button" style={styles.restartBtn}>
                <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 15 }}>
                  Start over
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : (
          <>
            {Array.from({ length: Math.min(VISIBLE_DEPTH, remaining) }, (_, d) => {
              const wordIndex = index + d;
              return (
                <SwipeCard
                  key={words[wordIndex].id}
                  word={words[wordIndex]}
                  depth={d}
                  isTop={d === 0}
                  audioPath={audioMap.get(words[wordIndex].id) ?? null}
                  onSwiped={handleSwiped}
                  onLongPress={() => router.push(`/vocabulary/${words[wordIndex].id}`)}
                />
              );
            })}
          </>
        )}
      </View>

      {/* Footer hints */}
      {remaining > 0 ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Swipe for next · Tap to flip · Long-press to edit
          </Text>
          <View style={styles.counterWrap}>
            <Text style={[styles.counter, { color: colors.textMuted }]}>
              {remaining} left
            </Text>
            <Pressable
              onPress={() => router.push(`/vocabulary/${words[index].id}`)}
              accessibilityLabel="Edit current word"
              hitSlop={8}
              style={styles.editBtn}
            >
              <Pencil size={16} color={colors.textMuted} />
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 8,
  },
  title: { fontSize: 26, fontWeight: '800' },
  headerActions: { flexDirection: 'row', gap: 10 },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  addBtn: {},
  kanaBar: {
    marginHorizontal: 20,
    marginTop: 4,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    paddingVertical: 8,
    paddingHorizontal: 12,
    gap: 4,
  },
  kanaRow: { fontSize: 15, letterSpacing: 3, paddingRight: 24 },
  deckArea: { flex: 1, marginHorizontal: 20, marginTop: 8 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  restartBtn: { marginTop: 8, padding: 12 },
  footer: {
    alignItems: 'center',
    paddingBottom: 28,
    paddingTop: 8,
    gap: 8,
  },
  hint: { fontSize: 12 },
  counterWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counter: { fontSize: 13, fontWeight: '600' },
  editBtn: { padding: 6 },
});
