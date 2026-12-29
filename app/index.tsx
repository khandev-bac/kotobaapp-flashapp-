import { useCallback, useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Pencil, Plus, Shuffle, Volume2, VolumeX } from 'lucide-react-native';

import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { SwipeCard } from '@/src/components/cards/SwipeCard';
import { useDatabase } from '@/src/hooks/useDatabase';
import { listAllAudioAssets } from '@/src/database/repositories/audio.repository';
import { listVocabulary } from '@/src/database/repositories/vocabulary.repository';
import { audioService } from '@/src/services/audio.service';
import { hapticSuccess } from '@/src/utils/haptics';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useTheme } from '@/src/theme';
import type { Vocabulary } from '@/src/types/models';

const VISIBLE_DEPTH = 3;
const MISS_REINSERT_AT = 3;

function shuffled<T>(arr: T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export default function CardDeckScreen() {
  const colors = useTheme();
  const insets = useSafeAreaInsets();
  const db = useDatabase();
  const [allWords, setAllWords] = useState<Vocabulary[]>([]);
  const [pending, setPending] = useState<Vocabulary[]>([]);
  const [audioMap, setAudioMap] = useState<Map<string, string>>(new Map());
  const [knownCount, setKnownCount] = useState(0);
  const [missCount, setMissCount] = useState(0);
  const [loading, setLoading] = useState(true);

  const autoPlayAudio = useSettingsStore((s) => s.autoPlayAudio);
  const ttsRate = useSettingsStore((s) => s.ttsRate);
  const ttsVoiceId = useSettingsStore((s) => s.ttsVoiceId);
  const updateSettings = useSettingsStore((s) => s.update);

  const load = useCallback(async () => {
    if (!db) return;
    setLoading(true);
    const [vocab, audio] = await Promise.all([
      listVocabulary(db, { sort: 'japanese' }),
      listAllAudioAssets(db),
    ]);
    setAllWords(vocab);
    setPending(vocab);
    // Most recent audio per word wins.
    const map = new Map<string, string>();
    for (const a of audio) {
      map.set(a.vocabularyId, a.localPath);
    }
    setAudioMap(map);
    setKnownCount(0);
    setMissCount(0);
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

  const topWord = pending[0];
  const topId = topWord?.id;

  // Auto-pronounce each new top card when enabled.
  useEffect(() => {
    if (!autoPlayAudio || !topWord) return;
    const path = audioMap.get(topWord.id);
    if (path) {
      void audioService.playFile(path);
    } else {
      audioService.speakJapanese(topWord.japanese, {
        rate: ttsRate,
        voiceId: ttsVoiceId,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [topId, autoPlayAudio]);

  const handleSwiped = (direction: 'left' | 'right') => {
    if (pending.length === 0) return;
    const [top, ...rest] = pending;
    if (direction === 'right') {
      // Known — remove from this session's rotation.
      setPending(rest);
      setKnownCount((c) => c + 1);
    } else {
      // Missed — reinsert a few cards ahead so it resurfaces soon.
      const pos = Math.min(MISS_REINSERT_AT, rest.length);
      const next = [...rest];
      next.splice(pos, 0, top);
      setPending(next);
      setMissCount((c) => c + 1);
    }
  };

  const restart = useCallback(() => {
    setPending(shuffled(allWords));
    setKnownCount(0);
    setMissCount(0);
  }, [allWords]);

  const shuffle = useCallback(() => {
    setPending((prev) => shuffled(prev));
  }, []);

  const toggleAutoPlay = useCallback(() => {
    void updateSettings({ autoPlayAudio: !autoPlayAudio }, db);
  }, [autoPlayAudio, db, updateSettings]);

  if (loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <Loading label="Loading your cards…" />
      </View>
    );
  }

  const finished = allWords.length > 0 && pending.length === 0;

  useEffect(() => {
    if (finished) hapticSuccess();
  }, [finished]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <Text style={[styles.title, { color: colors.text }]}>Kotoba</Text>
        <View style={styles.headerActions}>
          <Pressable
            onPress={toggleAutoPlay}
            accessibilityLabel={autoPlayAudio ? 'Disable auto pronunciation' : 'Enable auto pronunciation'}
            style={styles.iconBtn}
            hitSlop={8}
          >
            {autoPlayAudio ? (
              <Volume2 size={20} color={colors.accent} />
            ) : (
              <VolumeX size={20} color={colors.text} />
            )}
          </Pressable>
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

      {/* Card stack */}
      <View style={styles.deckArea}>
        {allWords.length === 0 ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="No cards yet"
              message="Tap + to create your first flashcard."
            />
          </View>
        ) : finished ? (
          <View style={styles.emptyWrap}>
            <EmptyState
              title="Session complete!"
              message={`${knownCount} known · ${missCount} missed. Swipe right on cards you know, left on ones you don't.`}
            />
            <Pressable onPress={restart} accessibilityRole="button" style={styles.restartBtn}>
              <Text style={{ color: colors.accent, fontWeight: '700', fontSize: 15 }}>
                Study again
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {Array.from({ length: Math.min(VISIBLE_DEPTH, pending.length) }, (_, d) => (
              <SwipeCard
                key={pending[d].id}
                word={pending[d]}
                depth={d}
                isTop={d === 0}
                audioPath={audioMap.get(pending[d].id) ?? null}
                onSwiped={handleSwiped}
                onLongPress={() => router.push(`/vocabulary/${pending[d].id}`)}
              />
            ))}
          </>
        )}
      </View>

      {/* Footer hints */}
      {pending.length > 0 ? (
        <View style={[styles.footer, { paddingBottom: insets.bottom + 16 }]}>
          <Text style={[styles.hint, { color: colors.textMuted }]}>
            Swipe right if you know it · left if you don't · tap to flip
          </Text>
          <View style={styles.counterWrap}>
            <Text style={[styles.counter, { color: colors.textMuted }]}>
              {pending.length} left{missCount > 0 ? ` · ${missCount} missed` : ''}
            </Text>
            <Pressable
              onPress={() => router.push(`/vocabulary/${pending[0].id}`)}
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
  deckArea: { flex: 1, marginHorizontal: 20, marginTop: 8 },
  emptyWrap: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  restartBtn: { marginTop: 8, padding: 12 },
  footer: {
    alignItems: 'center',
    paddingBottom: 28,
    paddingTop: 8,
    gap: 8,
  },
  hint: { fontSize: 12, textAlign: 'center', paddingHorizontal: 24 },
  counterWrap: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  counter: { fontSize: 13, fontWeight: '600' },
  editBtn: { padding: 6 },
});
