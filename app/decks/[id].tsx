import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { BookOpen, Pencil, Plus, Trash2, X } from 'lucide-react-native';
import { useForm, Controller } from 'react-hook-form';

import { Button } from '@/src/components/common/Button';
import { Card } from '@/src/components/common/Card';
import { Input } from '@/src/components/common/Input';
import { Loading } from '@/src/components/common/Loading';
import { VocabularyListItem } from '@/src/components/vocabulary/VocabularyListItem';
import { useDatabase } from '@/src/hooks/useDatabase';
import {
  addVocabularyToDeck,
  countDeckWords,
  deleteDeck,
  getDeckById,
  listDeckVocabularyIds,
  removeVocabularyFromDeck,
  updateDeck,
} from '@/src/database/repositories/decks.repository';
import { listVocabulary } from '@/src/database/repositories/vocabulary.repository';
import { deckInputSchema, type DeckInput } from '@/src/domain/services/validation';
import { zodResolver } from '@hookform/resolvers/zod';
import { useTheme } from '@/src/theme';
import { JLPT_LEVELS, type Deck, type JlptLevel, type Vocabulary } from '@/src/types/models';

export default function DeckDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const db = useDatabase();
  const colors = useTheme();

  const [deck, setDeck] = useState<Deck | null>(null);
  const [words, setWords] = useState<Vocabulary[]>([]);
  const [wordCount, setWordCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const [candidates, setCandidates] = useState<Vocabulary[]>([]);
  const [memberIds, setMemberIds] = useState<Set<string>>(new Set());

  const load = useCallback(async () => {
    if (!db || !id) return;
    setLoading(true);
    const d = await getDeckById(db, id);
    if (!d) {
      setDeck(null);
      setLoading(false);
      return;
    }
    setDeck(d);
    const [ws, ids, count] = await Promise.all([
      listVocabulary(db, { deckId: id, sort: 'japanese' }),
      listDeckVocabularyIds(db, id),
      countDeckWords(db, id),
    ]);
    setWords(ws);
    setMemberIds(new Set(ids));
    setWordCount(count);
    setLoading(false);
  }, [db, id]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadCandidates = useCallback(async () => {
    if (!db) return;
    const all = await listVocabulary(db, { sort: 'japanese', limit: 500 });
    setCandidates(all.filter((v) => !memberIds.has(v.id)));
  }, [db, memberIds]);

  useEffect(() => {
    if (adding) void loadCandidates();
  }, [adding, loadCandidates]);

  const removeWord = async (vocabId: string) => {
    if (!db || !id) return;
    await removeVocabularyFromDeck(db, id, vocabId);
    await load();
  };

  const addWord = async (vocabId: string) => {
    if (!db || !id) return;
    await addVocabularyToDeck(db, id, vocabId);
    setMemberIds((prev) => new Set(prev).add(vocabId));
    setCandidates((prev) => prev.filter((v) => v.id !== vocabId));
    await load();
  };

  const confirmDeleteDeck = () => {
    if (!db || !deck) return;
    Alert.alert(
      'Delete deck?',
      `"${deck.name}" will be deleted. The ${wordCount} words in it stay in your vocabulary library.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete deck',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              await deleteDeck(db, deck.id);
              router.back();
            })();
          },
        },
      ],
    );
  };

  if (loading) return <Loading />;
  if (!deck) {
    return (
      <View style={[styles.center, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.text }}>Deck not found.</Text>
        <Button title="Go back" variant="ghost" onPress={() => router.back()} />
      </View>
    );
  }

  if (editing) {
    return (
      <EditDeckForm
        deck={deck}
        onDone={async () => {
          setEditing(false);
          await load();
        }}
        onCancel={() => setEditing(false)}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Card>
          <View style={styles.deckHeader}>
            <View style={[styles.swatch, { backgroundColor: deck.color ?? colors.accent }]} />
            <View style={{ flex: 1 }}>
              <Text style={[styles.deckName, { color: colors.text }]}>{deck.name}</Text>
              {deck.description ? (
                <Text style={{ color: colors.textSecondary, fontSize: 13, marginTop: 2 }}>{deck.description}</Text>
              ) : null}
              <Text style={{ color: colors.textMuted, fontSize: 12, marginTop: 4 }}>
                {wordCount} words{deck.jlptLevel ? ` · ${deck.jlptLevel}` : ''}
              </Text>
            </View>
          </View>
          <View style={styles.deckActions}>
            <Button
              title={`Study deck (${wordCount})`}
              onPress={() => router.push(`/study/${deck.id}`)}
              disabled={wordCount === 0}
              style={{ flex: 1 }}
            />
            <Pressable
              onPress={() => setEditing(true)}
              accessibilityLabel="Edit deck"
              style={[styles.iconAction, { borderColor: colors.border }]}
            >
              <Pencil size={18} color={colors.text} />
            </Pressable>
            <Pressable
              onPress={confirmDeleteDeck}
              accessibilityLabel="Delete deck"
              style={[styles.iconAction, { borderColor: colors.danger }]}
            >
              <Trash2 size={18} color={colors.danger} />
            </Pressable>
          </View>
        </Card>

        <View style={styles.wordsHeader}>
          <Text style={[styles.sectionTitle, { color: colors.text }]}>Words</Text>
          <Pressable onPress={() => setAdding((a) => !a)} accessibilityRole="button" style={styles.addToggle}>
            {adding ? <X size={16} color={colors.accent} /> : <Plus size={16} color={colors.accent} />}
            <Text style={{ color: colors.accent, fontWeight: '600', fontSize: 13 }}>
              {adding ? 'Done' : 'Add words'}
            </Text>
          </Pressable>
        </View>

        {adding ? (
          <View style={styles.candidates}>
            <Text style={{ color: colors.textMuted, fontSize: 12, marginBottom: 8 }}>
              Tap a word to add it to this deck.
            </Text>
            <FlatList
              data={candidates}
              keyExtractor={(v) => v.id}
              style={{ maxHeight: 320 }}
              renderItem={({ item }) => (
                <Pressable
                  onPress={() => void addWord(item.id)}
                  style={({ pressed }) => [
                    styles.candidateRow,
                    { borderColor: colors.border, opacity: pressed ? 0.6 : 1 },
                  ]}
                >
                  <Text style={{ color: colors.text, fontSize: 15, fontWeight: '600' }}>{item.japanese}</Text>
                  <Text style={{ color: colors.textSecondary, fontSize: 13 }} numberOfLines={1}>
                    {item.meaning}
                  </Text>
                </Pressable>
              )}
              ListEmptyComponent={
                <Text style={{ color: colors.textMuted, paddingVertical: 16, textAlign: 'center' }}>
                  Every word is already in this deck.
                </Text>
              }
            />
          </View>
        ) : null}

        {words.length === 0 && !adding ? (
          <Card>
            <Text style={{ color: colors.textSecondary, textAlign: 'center', paddingVertical: 16 }}>
              This deck is empty. Add words to start studying.
            </Text>
          </Card>
        ) : (
          words.map((v) => (
            <View key={v.id} style={styles.wordRowWrap}>
              <View style={{ flex: 1 }}>
                <VocabularyListItem
                  item={v}
                  onPress={() => router.push(`/vocabulary/${v.id}`)}
                />
              </View>
              <Pressable
                onPress={() => void removeWord(v.id)}
                accessibilityLabel={`Remove ${v.japanese} from deck`}
                style={styles.removeBtn}
                hitSlop={8}
              >
                <X size={16} color={colors.danger} />
              </Pressable>
            </View>
          ))
        )}
        <View style={{ height: 32 }} />
      </ScrollView>
    </View>
  );
}

function EditDeckForm({
  deck,
  onDone,
  onCancel,
}: {
  deck: Deck;
  onDone: () => void;
  onCancel: () => void;
}) {
  const colors = useTheme();
  const db = useDatabase();
  const [saving, setSaving] = useState(false);
  const { control, handleSubmit, formState: { errors } } = useForm<DeckInput>({
    resolver: zodResolver(deckInputSchema),
    defaultValues: {
      name: deck.name,
      description: deck.description ?? '',
      jlptLevel: deck.jlptLevel ?? undefined,
      color: deck.color ?? undefined,
    },
  });

  const onSubmit = handleSubmit(async (values) => {
    if (!db || saving) return;
    setSaving(true);
    try {
      await updateDeck(db, deck.id, values);
      onDone();
    } catch (e) {
      Alert.alert('Save failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setSaving(false);
    }
  });

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
      <Controller
        control={control}
        name="name"
        render={({ field: { onChange, value } }) => (
          <Input label="Deck name *" value={value} onChangeText={onChange} error={errors.name?.message} />
        )}
      />
      <Controller
        control={control}
        name="description"
        render={({ field: { onChange, value } }) => (
          <Input label="Description" value={value ?? ''} onChangeText={onChange} multiline />
        )}
      />
      <Controller
        control={control}
        name="jlptLevel"
        render={({ field: { onChange, value } }) => (
          <View>
            <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>JLPT LEVEL</Text>
            <View style={styles.chipWrap}>
              <Pressable
                onPress={() => onChange(null)}
                style={[styles.chip, { backgroundColor: !value ? colors.accent : colors.surfaceAlt }]}
                accessibilityRole="button"
              >
                <Text style={{ color: !value ? colors.accentText : colors.text, fontWeight: '600', fontSize: 13 }}>None</Text>
              </Pressable>
              {JLPT_LEVELS.map((l) => (
                <Pressable
                  key={l}
                  onPress={() => onChange(l as JlptLevel)}
                  style={[styles.chip, { backgroundColor: value === l ? colors.accent : colors.surfaceAlt }]}
                  accessibilityRole="button"
                >
                  <Text style={{ color: value === l ? colors.accentText : colors.text, fontWeight: '600', fontSize: 13 }}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}
      />
      <View style={styles.editFooter}>
        <Button title="Cancel" variant="ghost" onPress={onCancel} style={{ flex: 1 }} />
        <Button title="Save" onPress={() => void onSubmit()} loading={saving} style={{ flex: 1 }} />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 8 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16 },
  deckHeader: { flexDirection: 'row', gap: 14, alignItems: 'center' },
  swatch: { width: 14, height: 48, borderRadius: 7 },
  deckName: { fontSize: 22, fontWeight: '800' },
  deckActions: { flexDirection: 'row', gap: 10, marginTop: 16 },
  iconAction: { width: 48, borderWidth: 1, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  wordsHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10 },
  sectionTitle: { fontSize: 17, fontWeight: '700' },
  addToggle: { flexDirection: 'row', alignItems: 'center', gap: 4, padding: 6 },
  candidates: { marginBottom: 12 },
  candidateRow: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    marginBottom: 8,
    backgroundColor: '#fff0',
  },
  wordRowWrap: { flexDirection: 'row', alignItems: 'center' },
  removeBtn: { padding: 10 },
  groupLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 8, marginBottom: 8, marginLeft: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  editFooter: { flexDirection: 'row', gap: 12, marginTop: 24 },
});
