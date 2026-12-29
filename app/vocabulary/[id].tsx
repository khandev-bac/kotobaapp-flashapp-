import { useCallback, useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';

import { AudioButton } from '@/src/components/audio/AudioButton';
import { Badge } from '@/src/components/common/Badge';
import { Button } from '@/src/components/common/Button';
import { Card } from '@/src/components/common/Card';
import { Loading } from '@/src/components/common/Loading';
import { VocabularyForm } from '@/src/components/vocabulary/VocabularyForm';
import { useDatabase } from '@/src/hooks/useDatabase';
import { listAudioForVocabulary } from '@/src/database/repositories/audio.repository';
import {
  deleteVocabulary,
  getVocabularyById,
} from '@/src/database/repositories/vocabulary.repository';
import { deleteAudioFile } from '@/src/services/audio.service';
import { useTheme } from '@/src/theme';
import type { AudioAsset, Vocabulary } from '@/src/types/models';
import { useSettingsStore } from '@/src/stores/settings.store';

export default function VocabularyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const colors = useTheme();
  const showRomaji = useSettingsStore((s) => s.showRomaji);

  const [word, setWord] = useState<Vocabulary | null>(null);
  const [audio, setAudio] = useState<AudioAsset[]>([]);
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  const load = useCallback(async () => {
    if (!db || !id) return;
    setLoading(true);
    const [v, a] = await Promise.all([
      getVocabularyById(db, id),
      listAudioForVocabulary(db, id),
    ]);
    setWord(v);
    setAudio(a);
    setNotFound(!v);
    setLoading(false);
  }, [db, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const confirmDelete = () => {
    if (!db || !word) return;
    Alert.alert(
      'Delete word?',
      `"${word.japanese}" will be removed from your vocabulary. Its review history is kept for statistics.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              for (const a of audio) await deleteAudioFile(a.localPath);
              await deleteVocabulary(db, word.id);
              router.back();
            })();
          },
        },
      ],
    );
  };

  if (loading) return <Loading />;
  if (notFound || !word) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Word not found.</Text>
        <Button title="Go back" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  if (editing) {
    return (
      <VocabularyForm
        initial={word}
        submitLabel="Save changes"
        onSaved={async () => {
          setEditing(false);
          await load();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  const primaryAudio = audio[0]?.localPath ?? null;
  const reading = word.hiragana ?? word.katakana;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.scroll}>
      <Card style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={{ flex: 1 }}>
            <Text style={[styles.japanese, { color: colors.text }]}>{word.japanese}</Text>
            {reading ? <Text style={[styles.reading, { color: colors.textSecondary }]}>{reading}</Text> : null}
            {showRomaji && word.romaji ? (
              <Text style={[styles.romaji, { color: colors.textMuted }]}>{word.romaji}</Text>
            ) : null}
          </View>
          <AudioButton text={word.japanese} audioPath={primaryAudio} size={48} />
        </View>
        <View style={styles.badgeRow}>
          {word.jlptLevel ? <Badge label={word.jlptLevel} /> : null}
          {word.partOfSpeech ? <Badge label={word.partOfSpeech} /> : null}
          {word.tags
            ?.split(',')
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => <Badge key={t} label={t} />)}
        </View>
      </Card>

      <Card>
        <Text style={[styles.label, { color: colors.textMuted }]}>MEANING</Text>
        <Text style={[styles.meaning, { color: colors.text }]}>{word.meaning}</Text>
      </Card>

      {word.exampleJapanese ? (
        <Card>
          <Text style={[styles.label, { color: colors.textMuted }]}>EXAMPLE</Text>
          <Text style={[styles.exampleJa, { color: colors.text }]}>{word.exampleJapanese}</Text>
          {word.exampleEnglish ? (
            <Text style={[styles.exampleEn, { color: colors.textSecondary }]}>{word.exampleEnglish}</Text>
          ) : null}
        </Card>
      ) : null}

      {word.notes ? (
        <Card>
          <Text style={[styles.label, { color: colors.textMuted }]}>NOTES</Text>
          <Text style={[styles.notes, { color: colors.text }]}>{word.notes}</Text>
        </Card>
      ) : null}

      {audio.length > 0 ? (
        <Card>
          <Text style={[styles.label, { color: colors.textMuted }]}>AUDIO ({audio.length})</Text>
          {audio.map((a) => (
            <View key={a.id} style={styles.audioRow}>
              <Text style={{ color: colors.textSecondary, flex: 1 }}>
                {a.source === 'recorded' ? 'Recording' : 'Imported file'}
              </Text>
              <AudioButton text={word.japanese} audioPath={a.localPath} size={36} />
            </View>
          ))}
        </Card>
      ) : null}

      <View style={styles.actions}>
        <Button title="Edit word" variant="secondary" onPress={() => setEditing(true)} style={styles.actionBtn} />
        <Pressable
          onPress={confirmDelete}
          accessibilityRole="button"
          accessibilityLabel="Delete word"
          style={({ pressed }) => [
            styles.deleteBtn,
            { borderColor: colors.danger, opacity: pressed ? 0.6 : 1 },
          ]}
        >
          <Trash2 size={18} color={colors.danger} />
          <Text style={{ color: colors.danger, fontWeight: '600' }}>Delete</Text>
        </Pressable>
      </View>
      <View style={{ height: 32 }} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  hero: { marginBottom: 12 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  japanese: { fontSize: 36, fontWeight: '800' },
  reading: { fontSize: 20, marginTop: 4 },
  romaji: { fontSize: 15, marginTop: 4, fontStyle: 'italic' },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 14 },
  label: { fontSize: 11, fontWeight: '700', letterSpacing: 0.8, marginBottom: 6 },
  meaning: { fontSize: 20, fontWeight: '600' },
  exampleJa: { fontSize: 17 },
  exampleEn: { fontSize: 14, marginTop: 6, fontStyle: 'italic' },
  notes: { fontSize: 14, lineHeight: 21 },
  audioRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 8 },
  actions: { flexDirection: 'row', gap: 12, marginTop: 20 },
  actionBtn: { flex: 1 },
  deleteBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    borderWidth: 1,
    borderRadius: 14,
    paddingHorizontal: 18,
  },
});
