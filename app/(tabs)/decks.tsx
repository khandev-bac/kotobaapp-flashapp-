import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { ChevronRight, Plus } from 'lucide-react-native';

import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { useDecks } from '@/src/features/decks/useDecks';
import { useTheme } from '@/src/theme';

const DECK_COLORS = ['#C2410C', '#2563EB', '#047857', '#7C3AED', '#BE185D', '#B45309'];

export default function DecksScreen() {
  const colors = useTheme();
  const { decks, loading, reload } = useDecks();

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Decks</Text>
        <Pressable
          onPress={() => router.push('/decks/create')}
          accessibilityRole="button"
          accessibilityLabel="Create deck"
          style={[styles.addBtn, { backgroundColor: colors.accent }]}
        >
          <Plus size={20} color={colors.accentText} />
        </Pressable>
      </View>

      {loading ? (
        <Loading />
      ) : (
        <ScrollView contentContainerStyle={styles.list}>
          {decks.length === 0 ? (
            <EmptyState
              title="No decks yet"
              message="Decks group words by topic or JLPT level. Create your first deck."
            />
          ) : (
            decks.map((deck, i) => {
              const color = deck.color ?? DECK_COLORS[i % DECK_COLORS.length];
              return (
                <Pressable
                  key={deck.id}
                  onPress={() => router.push(`/decks/${deck.id}`)}
                  accessibilityRole="button"
                  style={({ pressed }) => [
                    styles.row,
                    {
                      backgroundColor: colors.card,
                      borderColor: colors.border,
                      opacity: pressed ? 0.7 : 1,
                    },
                  ]}
                >
                  <View style={[styles.swatch, { backgroundColor: color }]} />
                  <View style={styles.info}>
                    <Text style={[styles.name, { color: colors.text }]}>{deck.name}</Text>
                    <Text style={[styles.meta, { color: colors.textMuted }]}>
                      {deck.wordCount} words · {deck.dueCount} due
                      {deck.jlptLevel ? ` · ${deck.jlptLevel}` : ''}
                    </Text>
                  </View>
                  <ChevronRight size={18} color={colors.textMuted} />
                </Pressable>
              );
            })
          )}
          <Pressable onPress={() => void reload()} style={styles.refresh} accessibilityRole="button">
            <Text style={{ color: colors.textMuted, fontSize: 12 }}>Refresh</Text>
          </Pressable>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 12 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '800' },
  addBtn: { width: 40, height: 40, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  list: { paddingHorizontal: 20, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
  },
  swatch: { width: 14, height: 40, borderRadius: 7 },
  info: { flex: 1 },
  name: { fontSize: 16, fontWeight: '600' },
  meta: { fontSize: 12, marginTop: 2 },
  refresh: { alignItems: 'center', marginTop: 8, padding: 8 },
});
