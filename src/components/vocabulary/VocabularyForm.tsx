import { useEffect, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useForm, Controller, useWatch } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as DocumentPicker from 'expo-document-picker';
import { useAudioRecorder, RecordingPresets, requestRecordingPermissionsAsync } from 'expo-audio';
import { Mic, Play, Square, Trash2, Upload, Volume2, X } from 'lucide-react-native';

import { Button } from '@/src/components/common/Button';
import { Card } from '@/src/components/common/Card';
import { Input } from '@/src/components/common/Input';
import { useDatabase } from '@/src/hooks/useDatabase';
import {
  vocabularyInputSchema,
  type VocabularyInput,
} from '@/src/domain/services/validation';
import { deleteAudioAsset, listAudioForVocabulary } from '@/src/database/repositories/audio.repository';
import {
  createVocabulary,
  findByJapanese,
  updateVocabulary,
} from '@/src/database/repositories/vocabulary.repository';
import type { Database } from '@/src/database/types';
import { audioService, deleteAudioFile, importAudioToVocabulary } from '@/src/services/audio.service';
import { useTheme } from '@/src/theme';
import {
  JLPT_LEVELS,
  PARTS_OF_SPEECH,
  type AudioAsset,
  type JlptLevel,
  type PartOfSpeech,
  type Vocabulary,
} from '@/src/types/models';

interface PendingAudio {
  uri: string;
  source: 'imported' | 'recorded';
  mimeType: string | null;
}

interface VocabularyFormProps {
  initial?: Vocabulary;
  submitLabel?: string;
  onSaved: (id: string) => void;
  onCancel?: () => void;
}

export function VocabularyForm({ initial, submitLabel = 'Save', onSaved, onCancel }: VocabularyFormProps) {
  const colors = useTheme();
  const db = useDatabase();
  const isEdit = Boolean(initial);

  const {
    control,
    handleSubmit,
    formState: { errors, isSubmitting },
    setError,
  } = useForm<VocabularyInput>({
    resolver: zodResolver(vocabularyInputSchema),
    defaultValues: {
      japanese: initial?.japanese ?? '',
      hiragana: initial?.hiragana ?? '',
      katakana: initial?.katakana ?? '',
      romaji: initial?.romaji ?? '',
      meaning: initial?.meaning ?? '',
      partOfSpeech: initial?.partOfSpeech ?? undefined,
      jlptLevel: initial?.jlptLevel ?? undefined,
      exampleJapanese: initial?.exampleJapanese ?? '',
      exampleEnglish: initial?.exampleEnglish ?? '',
      notes: initial?.notes ?? '',
      tags: initial?.tags ?? '',
    },
  });

  const [pendingAudio, setPendingAudio] = useState<PendingAudio | null>(null);
  const [existingAudio, setExistingAudio] = useState<AudioAsset[]>([]);
  const [recording, setRecording] = useState(false);
  const savingRef = useRef(false);
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY);

  useEffect(() => {
    if (!db || !initial) return;
    void listAudioForVocabulary(db, initial.id).then(setExistingAudio);
  }, [db, initial]);

  const importAudio = async () => {
    const result = await DocumentPicker.getDocumentAsync({
      type: ['audio/*', 'video/mp4', '*/*'],
      copyToCacheDirectory: true,
    });
    if (result.canceled || !result.assets?.[0]) return;
    const asset = result.assets[0];
    setPendingAudio({
      uri: asset.uri,
      source: 'imported',
      mimeType: asset.mimeType ?? null,
    });
  };

  const toggleRecording = async () => {
    if (recording) {
      await recorder.stop();
      setRecording(false);
      const uri = recorder.uri;
      if (uri) {
        setPendingAudio({ uri, source: 'recorded', mimeType: 'audio/mp4' });
      }
      return;
    }
    const perm = await requestRecordingPermissionsAsync();
    if (!perm.granted) {
      Alert.alert('Microphone access needed', 'Enable microphone access to record pronunciation.');
      return;
    }
    try {
      await recorder.prepareToRecordAsync();
      recorder.record();
      setRecording(true);
    } catch {
      Alert.alert('Recording failed', 'Could not start the microphone.');
    }
  };

  const removeExistingAudio = async (asset: AudioAsset) => {
    if (!db) return;
    await deleteAudioAsset(db, asset.id);
    await deleteAudioFile(asset.localPath);
    setExistingAudio((prev) => prev.filter((a) => a.id !== asset.id));
  };

  const onSubmit = handleSubmit(async (values) => {
    if (!db || savingRef.current) return;
    savingRef.current = true;
    try {
      // Duplicate check: exact same Japanese word already exists (create only,
      // or when the word itself changed during edit).
      const japaneseChanged = !initial || values.japanese.trim() !== initial.japanese;
      if (japaneseChanged) {
        const dup = await findByJapanese(db, values.japanese);
        if (dup && dup.id !== initial?.id) {
          setError('japanese', { message: 'A word with this Japanese text already exists' });
          return;
        }
      }

      let vocabId: string;
      if (initial) {
        await updateVocabulary(db, initial.id, values);
        vocabId = initial.id;
      } else {
        const created = await createVocabulary(db, values);
        vocabId = created.id;
      }

      if (pendingAudio) {
        const asset = await importAudioToVocabulary(
          db,
          vocabId,
          pendingAudio.uri,
          pendingAudio.source,
          pendingAudio.mimeType,
        );
        if (!asset) {
          Alert.alert('Audio not saved', 'The word was saved, but the audio file could not be imported.');
        } else {
          setExistingAudio((prev) => [...prev, asset]);
        }
        setPendingAudio(null);
      }
      onSaved(vocabId);
    } catch (e) {
      Alert.alert('Save failed', e instanceof Error ? e.message : 'Could not save the word.');
    } finally {
      savingRef.current = false;
    }
  });

  const watchedJapanese = useWatch({ control, name: 'japanese' });
  const previewText = watchedJapanese || '';

  return (
    <ScrollView
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={styles.scroll}
      keyboardShouldPersistTaps="handled"
    >
      <Controller
        control={control}
        name="japanese"
        render={({ field: { onChange, value } }) => (
          <Input
            label="Japanese word *"
            value={value}
            onChangeText={onChange}
            placeholder="食べる"
            error={errors.japanese?.message}
            autoCapitalize="none"
          />
        )}
      />
      <View style={styles.row}>
        <View style={styles.half}>
          <Controller
            control={control}
            name="hiragana"
            render={({ field: { onChange, value } }) => (
              <Input label="Hiragana" value={value ?? ''} onChangeText={onChange} placeholder="たべる" autoCapitalize="none" />
            )}
          />
        </View>
        <View style={styles.half}>
          <Controller
            control={control}
            name="katakana"
            render={({ field: { onChange, value } }) => (
              <Input label="Katakana" value={value ?? ''} onChangeText={onChange} placeholder="タベル" autoCapitalize="none" />
            )}
          />
        </View>
      </View>
      <Controller
        control={control}
        name="romaji"
        render={({ field: { onChange, value } }) => (
          <Input label="Romaji" value={value ?? ''} onChangeText={onChange} placeholder="taberu" autoCapitalize="none" />
        )}
      />
      <Controller
        control={control}
        name="meaning"
        render={({ field: { onChange, value } }) => (
          <Input
            label="English meaning *"
            value={value}
            onChangeText={onChange}
            placeholder="to eat"
            error={errors.meaning?.message}
          />
        )}
      />

      <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>PART OF SPEECH</Text>
      <Controller
        control={control}
        name="partOfSpeech"
        render={({ field: { onChange, value } }) => (
          <ChipRow
            options={PARTS_OF_SPEECH}
            value={value ?? null}
            onChange={(v) => onChange(v as PartOfSpeech | null)}
            allowClear
          />
        )}
      />

      <Text style={[styles.groupLabel, { color: colors.textSecondary }]}>JLPT LEVEL</Text>
      <Controller
        control={control}
        name="jlptLevel"
        render={({ field: { onChange, value } }) => (
          <ChipRow
            options={JLPT_LEVELS}
            value={value ?? null}
            onChange={(v) => onChange(v as JlptLevel | null)}
            allowClear
          />
        )}
      />

      <Controller
        control={control}
        name="exampleJapanese"
        render={({ field: { onChange, value } }) => (
          <Input label="Example sentence" value={value ?? ''} onChangeText={onChange} placeholder="パンを食べます。" />
        )}
      />
      <Controller
        control={control}
        name="exampleEnglish"
        render={({ field: { onChange, value } }) => (
          <Input label="Example translation" value={value ?? ''} onChangeText={onChange} placeholder="I eat bread." />
        )}
      />
      <Controller
        control={control}
        name="notes"
        render={({ field: { onChange, value } }) => (
          <Input label="Notes" value={value ?? ''} onChangeText={onChange} placeholder="Additional notes…" multiline />
        )}
      />
      <Controller
        control={control}
        name="tags"
        render={({ field: { onChange, value } }) => (
          <Input label="Tags (comma separated)" value={value ?? ''} onChangeText={onChange} placeholder="food, daily" autoCapitalize="none" />
        )}
      />

      <Card style={styles.audioCard}>
        <Text style={[styles.audioTitle, { color: colors.text }]}>Pronunciation audio</Text>
        <Text style={[styles.audioHint, { color: colors.textMuted }]}>
          Attached audio is used during study. Otherwise device text-to-speech is used.
        </Text>

        {previewText ? (
          <View style={styles.ttsRow}>
            <Volume2 size={16} color={colors.accent} />
            <Text style={[styles.ttsText, { color: colors.textSecondary }]} numberOfLines={1}>
              {previewText}
            </Text>
            <Pressable
              onPress={() => audioService.speakJapanese(previewText)}
              accessibilityRole="button"
              accessibilityLabel="Preview pronunciation"
              style={styles.iconBtn}
            >
              <Play size={16} color={colors.accent} />
            </Pressable>
          </View>
        ) : null}

        <View style={styles.audioActions}>
          <AudioAction icon={Upload} label="Import" onPress={() => void importAudio()} colors={colors} />
          <AudioAction
            icon={recording ? Square : Mic}
            label={recording ? 'Stop' : 'Record'}
            onPress={() => void toggleRecording()}
            active={recording}
            colors={colors}
          />
        </View>

        {pendingAudio ? (
          <View style={[styles.pendingRow, { borderColor: colors.border }]}>
            <Text style={{ color: colors.text, flex: 1 }} numberOfLines={1}>
              New {pendingAudio.source === 'recorded' ? 'recording' : 'audio file'} ready to save
            </Text>
            <Pressable onPress={() => setPendingAudio(null)} accessibilityLabel="Remove pending audio" hitSlop={8}>
              <X size={18} color={colors.danger} />
            </Pressable>
          </View>
        ) : null}

        {existingAudio.map((asset) => (
          <View key={asset.id} style={[styles.pendingRow, { borderColor: colors.border }]}>
            <Text style={{ color: colors.textSecondary, flex: 1 }} numberOfLines={1}>
              {asset.source === 'recorded' ? 'Recording' : 'Imported audio'}
            </Text>
            <Pressable
              onPress={() => void audioService.playFile(asset.localPath)}
              accessibilityLabel="Play audio"
              hitSlop={8}
              style={{ marginRight: 12 }}
            >
              <Play size={16} color={colors.accent} />
            </Pressable>
            <Pressable onPress={() => void removeExistingAudio(asset)} accessibilityLabel="Delete audio" hitSlop={8}>
              <Trash2 size={16} color={colors.danger} />
            </Pressable>
          </View>
        ))}
      </Card>

      <View style={styles.footer}>
        {onCancel ? <Button title="Cancel" variant="ghost" onPress={onCancel} style={styles.footerBtn} /> : null}
        <Button
          title={isSubmitting ? 'Saving…' : submitLabel}
          onPress={() => void onSubmit()}
          loading={isSubmitting}
          style={styles.footerBtn}
        />
      </View>
      <View style={{ height: 40 }} />
    </ScrollView>
  );
}

function ChipRow({
  options,
  value,
  onChange,
  allowClear,
}: {
  options: readonly string[];
  value: string | null;
  onChange: (value: string | null) => void;
  allowClear?: boolean;
}) {
  const colors = useTheme();
  return (
    <View style={styles.chipWrap}>
      {allowClear ? (
        <Chip label="—" active={value === null} onPress={() => onChange(null)} />
      ) : null}
      {options.map((opt) => (
        <Chip key={opt} label={opt} active={value === opt} onPress={() => onChange(opt)} />
      ))}
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  const colors = useTheme();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={[
        styles.chip,
        { backgroundColor: active ? colors.accent : colors.surfaceAlt },
      ]}
    >
      <Text style={{ color: active ? colors.accentText : colors.text, fontSize: 13, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

function AudioAction({
  icon: Icon,
  label,
  onPress,
  active,
  colors,
}: {
  icon: typeof Mic;
  label: string;
  onPress: () => void;
  active?: boolean;
  colors: ReturnType<typeof useTheme>;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.audioAction,
        {
          borderColor: active ? colors.danger : colors.border,
          backgroundColor: active ? `${colors.danger}22` : colors.surface,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Icon size={16} color={active ? colors.danger : colors.accent} />
      <Text style={{ color: active ? colors.danger : colors.text, fontSize: 13, fontWeight: '600' }}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 12 },
  row: { flexDirection: 'row', gap: 12 },
  half: { flex: 1 },
  groupLabel: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 8, marginBottom: 8, marginLeft: 2 },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginBottom: 6 },
  chip: { borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8 },
  audioCard: { marginTop: 10 },
  audioTitle: { fontSize: 16, fontWeight: '700' },
  audioHint: { fontSize: 12, marginTop: 4, marginBottom: 10 },
  ttsRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  ttsText: { flex: 1, fontSize: 14 },
  iconBtn: { padding: 6 },
  audioActions: { flexDirection: 'row', gap: 10 },
  audioAction: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderRadius: 12,
    paddingVertical: 12,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    borderTopWidth: StyleSheet.hairlineWidth,
    marginTop: 10,
    paddingTop: 10,
  },
  footer: { flexDirection: 'row', gap: 12, marginTop: 20 },
  footerBtn: { flex: 1 },
});
