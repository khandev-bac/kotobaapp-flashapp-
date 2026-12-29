import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import {
  BarChart3,
  ChevronRight,
  Download,
  FileJson,
  MonitorSmartphone,
  Moon,
  Sun,
  Upload,
} from 'lucide-react-native';

import { Card } from '@/src/components/common/Card';
import { Screen } from '@/src/components/common/Screen';
import { useDatabase } from '@/src/hooks/useDatabase';
import {
  exportBackupZip,
  exportVocabularyJson,
  importBackup,
  importVocabularyJson,
  pickAndParseBackup,
  pickAndParseVocabularyJson,
  previewBackup,
  shareFile,
} from '@/src/services/backup.service';
import { audioService, type JapaneseVoice } from '@/src/services/audio.service';
import { useSettingsStore } from '@/src/stores/settings.store';
import { useTheme } from '@/src/theme';
import { JLPT_LEVELS, type JlptLevel } from '@/src/types/models';

export default function SettingsScreen() {
  const colors = useTheme();
  const db = useDatabase();
  const settings = useSettingsStore();
  const update = useSettingsStore((s) => s.update);
  const [voices, setVoices] = useState<JapaneseVoice[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  useEffect(() => {
    void audioService.listJapaneseVoices().then(setVoices);
  }, []);

  const set = (patch: Parameters<typeof update>[0]) => {
    void update(patch, db);
  };

  const doExportBackup = async () => {
    if (!db) return;
    setBusy('export');
    try {
      const uri = await exportBackupZip(db);
      await shareFile(uri);
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setBusy(null);
    }
  };

  const doImportBackup = async () => {
    if (!db) return;
    setBusy('import');
    try {
      const file = await pickAndParseBackup();
      const preview = previewBackup(file);
      Alert.alert(
        'Restore backup?',
        `This backup contains ${preview.counts.vocabulary} words, ${preview.counts.decks} decks, ${preview.counts.reviews} reviews and ${preview.audioFileCount} audio files.\n\nChoose how to import:`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Merge',
            onPress: () =>
              void importBackup(db, file, 'merge')
                .then(() => Alert.alert('Import complete', 'Backup merged into your data.'))
                .catch((e) => Alert.alert('Import failed', String(e))),
          },
          {
            text: 'Replace all',
            style: 'destructive',
            onPress: () =>
              void importBackup(db, file, 'replace')
                .then(() => Alert.alert('Import complete', 'All data was replaced with the backup.'))
                .catch((e) => Alert.alert('Import failed', String(e))),
          },
        ],
      );
    } catch (e) {
      if (e instanceof Error && e.message !== 'No file selected') {
        Alert.alert('Import failed', e.message);
      }
    } finally {
      setBusy(null);
    }
  };

  const doExportJson = async () => {
    if (!db) return;
    setBusy('json-export');
    try {
      const uri = await exportVocabularyJson(db);
      await shareFile(uri, 'application/json');
    } catch (e) {
      Alert.alert('Export failed', e instanceof Error ? e.message : 'Unknown error');
    } finally {
      setBusy(null);
    }
  };

  const doImportJson = async () => {
    if (!db) return;
    setBusy('json-import');
    try {
      const payload = await pickAndParseVocabularyJson();
      Alert.alert(
        'Import vocabulary?',
        `This file contains ${payload.vocabulary.length} words and ${payload.decks.length} decks. Existing entries with the same IDs are kept.`,
        [
          { text: 'Cancel', style: 'cancel' },
          {
            text: 'Import',
            onPress: () =>
              void importVocabularyJson(db, payload)
                .then(() => Alert.alert('Import complete', `${payload.vocabulary.length} words imported.`))
                .catch((e) => Alert.alert('Import failed', String(e))),
          },
        ],
      );
    } catch (e) {
      if (e instanceof Error && e.message !== 'No file selected') {
        Alert.alert('Import failed', e.message);
      }
    } finally {
      setBusy(null);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.scroll}>
        <Text style={[styles.title, { color: colors.text }]}>Settings</Text>

        <SectionLabel text="Appearance" colors={colors} />
        <Card>
          <SettingRow label="Theme">
            <View style={styles.segment}>
              {(['auto', 'light', 'dark'] as const).map((t) => (
                <Pressable
                  key={t}
                  onPress={() => set({ theme: t })}
                  style={[
                    styles.segmentItem,
                    {
                      backgroundColor:
                        settings.theme === t ? colors.accent : colors.surfaceAlt,
                    },
                  ]}
                  accessibilityRole="button"
                >
                  <Text
                    style={{
                      color: settings.theme === t ? colors.accentText : colors.text,
                      fontSize: 13,
                      fontWeight: '600',
                      textTransform: 'capitalize',
                    }}
                  >
                    {t === 'auto' ? 'Auto' : t === 'light' ? 'Light' : 'Dark'}
                  </Text>
                </Pressable>
              ))}
            </View>
          </SettingRow>
        </Card>

        <SectionLabel text="Learning" colors={colors} />
        <Card>
          <ToggleRow
            label="Show romaji"
            value={settings.showRomaji}
            onChange={(v) => set({ showRomaji: v })}
          />
          <ToggleRow
            label="Auto-play audio"
            value={settings.autoPlayAudio}
            onChange={(v) => set({ autoPlayAudio: v })}
          />
          <SettingRow label="Daily goal">
            <View style={styles.stepper}>
              <StepButton label="−" onPress={() => set({ dailyStudyGoal: Math.max(1, settings.dailyStudyGoal - 5) })} colors={colors} />
              <Text style={[styles.stepperValue, { color: colors.text }]}>{settings.dailyStudyGoal}</Text>
              <StepButton label="+" onPress={() => set({ dailyStudyGoal: Math.min(500, settings.dailyStudyGoal + 5) })} colors={colors} />
            </View>
          </SettingRow>
          <SettingRow label="Default JLPT">
            <View style={styles.chipRow}>
              <Pressable
                onPress={() => set({ defaultJlptLevel: null })}
                style={[styles.miniChip, { backgroundColor: !settings.defaultJlptLevel ? colors.accent : colors.surfaceAlt }]}
                accessibilityRole="button"
              >
                <Text style={{ color: !settings.defaultJlptLevel ? colors.accentText : colors.text, fontSize: 12, fontWeight: '600' }}>Any</Text>
              </Pressable>
              {JLPT_LEVELS.map((l) => (
                <Pressable
                  key={l}
                  onPress={() => set({ defaultJlptLevel: l as JlptLevel })}
                  style={[styles.miniChip, { backgroundColor: settings.defaultJlptLevel === l ? colors.accent : colors.surfaceAlt }]}
                  accessibilityRole="button"
                >
                  <Text style={{ color: settings.defaultJlptLevel === l ? colors.accentText : colors.text, fontSize: 12, fontWeight: '600' }}>{l}</Text>
                </Pressable>
              ))}
            </View>
          </SettingRow>
        </Card>

        <SectionLabel text="Audio" colors={colors} />
        <Card>
          <SettingRow label="TTS speed">
            <View style={styles.stepper}>
              <StepButton label="−" onPress={() => set({ ttsRate: Math.max(0.5, +(settings.ttsRate - 0.1).toFixed(1)) })} colors={colors} />
              <Text style={[styles.stepperValue, { color: colors.text }]}>{settings.ttsRate.toFixed(1)}×</Text>
              <StepButton label="+" onPress={() => set({ ttsRate: Math.min(1.5, +(settings.ttsRate + 0.1).toFixed(1)) })} colors={colors} />
            </View>
          </SettingRow>
          <SettingRow label="Japanese voice">
            {voices.length === 0 ? (
              <Text style={{ color: colors.textMuted, fontSize: 13 }}>
                No Japanese voices found. Install one in system settings for offline TTS.
              </Text>
            ) : (
              <View style={styles.chipRow}>
                <Pressable
                  onPress={() => set({ ttsVoiceId: null })}
                  style={[styles.miniChip, { backgroundColor: !settings.ttsVoiceId ? colors.accent : colors.surfaceAlt }]}
                  accessibilityRole="button"
                >
                  <Text style={{ color: !settings.ttsVoiceId ? colors.accentText : colors.text, fontSize: 12, fontWeight: '600' }}>Default</Text>
                </Pressable>
                {voices.slice(0, 6).map((v) => (
                  <Pressable
                    key={v.id}
                    onPress={() => set({ ttsVoiceId: v.id })}
                    style={[styles.miniChip, { backgroundColor: settings.ttsVoiceId === v.id ? colors.accent : colors.surfaceAlt }]}
                    accessibilityRole="button"
                  >
                    <Text style={{ color: settings.ttsVoiceId === v.id ? colors.accentText : colors.text, fontSize: 12, fontWeight: '600' }} numberOfLines={1}>
                      {v.name}
                    </Text>
                  </Pressable>
                ))}
              </View>
            )}
          </SettingRow>
        </Card>

        <SectionLabel text="Data" colors={colors} />
        <Card>
          <LinkRow icon={BarChart3} label="Statistics" onPress={() => router.push('/statistics')} colors={colors} />
          <LinkRow icon={Download} label="Export full backup (.zip)" onPress={() => void doExportBackup()} disabled={busy === 'export'} colors={colors} />
          <LinkRow icon={Upload} label="Restore backup (.zip)" onPress={() => void doImportBackup()} disabled={busy === 'import'} colors={colors} />
          <LinkRow icon={FileJson} label="Export vocabulary (.json)" onPress={() => void doExportJson()} disabled={busy === 'json-export'} colors={colors} />
          <LinkRow icon={FileJson} label="Import vocabulary (.json)" onPress={() => void doImportJson()} disabled={busy === 'json-import'} colors={colors} />
        </Card>

        <SectionLabel text="About" colors={colors} />
        <Card>
          <View style={styles.aboutRow}>
            <MonitorSmartphone size={18} color={colors.textMuted} />
            <Text style={{ color: colors.textSecondary, fontSize: 13 }}>
              Kotoba 1.0.0 — offline-first Japanese vocabulary trainer. All data stays on this device.
            </Text>
          </View>
        </Card>
        <View style={{ height: 32 }} />
      </ScrollView>
    </Screen>
  );
}

function SectionLabel({ text, colors }: { text: string; colors: ReturnType<typeof useTheme> }) {
  return <Text style={[styles.section, { color: colors.textMuted }]}>{text.toUpperCase()}</Text>;
}

function SettingRow({ label, children }: { label: string; children: React.ReactNode }) {
  const colors = useTheme();
  return (
    <View style={styles.settingRow}>
      <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
      <View style={styles.settingControl}>{children}</View>
    </View>
  );
}

function ToggleRow({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  const colors = useTheme();
  return (
    <View style={styles.settingRow}>
      <Text style={[styles.settingLabel, { color: colors.text }]}>{label}</Text>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.accent }} />
    </View>
  );
}

function StepButton({ label, onPress, colors }: { label: string; onPress: () => void; colors: ReturnType<typeof useTheme> }) {
  return (
    <Pressable
      onPress={onPress}
      style={[styles.stepBtn, { backgroundColor: colors.surfaceAlt }]}
      accessibilityRole="button"
    >
      <Text style={{ color: colors.text, fontSize: 18, fontWeight: '700' }}>{label}</Text>
    </Pressable>
  );
}

function LinkRow({
  icon: Icon,
  label,
  onPress,
  disabled,
  colors,
}: {
  icon: typeof Download;
  label: string;
  onPress: () => void;
  disabled?: boolean;
  colors: ReturnType<typeof useTheme>;
}) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      style={({ pressed }) => [styles.linkRow, { opacity: disabled ? 0.5 : pressed ? 0.6 : 1 }]}
    >
      <Icon size={18} color={colors.accent} />
      <Text style={[styles.linkLabel, { color: colors.text }]}>{label}</Text>
      <ChevronRight size={16} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 8 },
  title: { fontSize: 28, fontWeight: '800', marginBottom: 16 },
  section: { fontSize: 12, fontWeight: '700', letterSpacing: 0.8, marginTop: 22, marginBottom: 8, marginLeft: 4 },
  settingRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingVertical: 10, gap: 12 },
  settingLabel: { fontSize: 15, flexShrink: 1 },
  settingControl: { flexShrink: 0 },
  segment: { flexDirection: 'row', borderRadius: 10, overflow: 'hidden' },
  segmentItem: { paddingHorizontal: 12, paddingVertical: 7 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  stepBtn: { width: 32, height: 32, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
  stepperValue: { fontSize: 15, fontWeight: '700', minWidth: 44, textAlign: 'center' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'flex-end', maxWidth: 240 },
  miniChip: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 5 },
  linkRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  linkLabel: { flex: 1, fontSize: 15 },
  aboutRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
});
