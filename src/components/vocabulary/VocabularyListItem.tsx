import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ChevronRight } from 'lucide-react-native';

import { Badge } from '@/src/components/common/Badge';
import { useTheme } from '@/src/theme';
import type { Vocabulary } from '@/src/types/models';
import { useSettingsStore } from '@/src/stores/settings.store';

export function VocabularyListItem({
  item,
  onPress,
  showDecks,
}: {
  item: Vocabulary;
  onPress: () => void;
  showDecks?: string[];
}) {
  const colors = useTheme();
  const showRomaji = useSettingsStore((s) => s.showRomaji);
  const reading = item.hiragana ?? item.katakana;

  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.japanese}, ${item.meaning}`}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.main}>
        <View style={styles.titleRow}>
          <Text style={[styles.japanese, { color: colors.text }]}>{item.japanese}</Text>
          {item.jlptLevel ? <Badge label={item.jlptLevel} /> : null}
        </View>
        <Text style={[styles.meaning, { color: colors.textSecondary }]} numberOfLines={1}>
          {item.meaning}
        </Text>
        <View style={styles.metaRow}>
          {reading ? (
            <Text style={[styles.meta, { color: colors.textMuted }]}>{reading}</Text>
          ) : null}
          {showRomaji && item.romaji ? (
            <Text style={[styles.meta, { color: colors.textMuted }]}>{item.romaji}</Text>
          ) : null}
          {item.partOfSpeech ? (
            <Text style={[styles.meta, { color: colors.textMuted }]}>{item.partOfSpeech}</Text>
          ) : null}
          {showDecks?.map((d) => (
            <Text key={d} style={[styles.deck, { color: colors.accent }]}>
              {d}
            </Text>
          ))}
        </View>
      </View>
      <ChevronRight size={20} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
  },
  main: { flex: 1 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  japanese: { fontSize: 19, fontWeight: '700' },
  meaning: { fontSize: 14, marginTop: 2 },
  metaRow: { flexDirection: 'row', gap: 10, marginTop: 6, flexWrap: 'wrap' },
  meta: { fontSize: 12 },
  deck: { fontSize: 12, fontWeight: '600' },
});
