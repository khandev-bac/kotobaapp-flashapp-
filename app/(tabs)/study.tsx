import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { BookOpen, ChevronRight, Layers } from 'lucide-react-native';

import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import type { DeckSummary } from '@/src/database/repositories/decks.repository';
import { useDecks } from '@/src/features/decks/useDecks';
import { useDueCount } from '@/src/features/study/useStudySession';
import { useTheme } from '@/src/theme';

export default function StudyHubScreen() {
  const colors = useTheme();
  const { decks, loading } = useDecks();
  const { due: totalDue } = useDueCount(undefined);

  if (loading) return <Loading />;

  return (
    <ScrollView style={{ flex: 1, backgroundColor: colors.background }} contentContainerStyle={styles.scroll}>
      <Text style={[styles.title, { color: colors.text }]}>Study</Text>
      <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
        {totalDue} card{totalDue === 1 ? '' : 's'} due across all decks
      </Text>

      <Pressable
        onPress={() => router.push('/study/all')}
        accessibilityRole="button"
        style={({ pressed }) => [
          styles.allCard,
          { backgroundColor: colors.accent, opacity: pressed ? 0.85 : 1 },
        ]}
      >
        <BookOpen size={26} color={colors.accentText} />
        <View style={styles.allText}>
          <Text style={[styles.allTitle, { color: colors.accentText }]}>Study all words</Text>
          <Text style={[styles.allSub, { color: colors.accentText, opacity: 0.85 }]}>
            Mixed review session
          </Text>
        </View>
        <ChevronRight size={22} color={colors.accentText} />
      </Pressable>

      <Text style={[styles.section, { color: colors.text }]}>By deck</Text>
      {decks.length === 0 ? (
        <EmptyState title="No decks yet" message="Create a deck to study a focused set of words." />
      ) : (
        decks.map((deck) => (
          <DeckRow key={deck.id} deck={deck} />
        ))
      )}
      <View style={{ height: 24 }} />
    </ScrollView>
  );
}

function DeckRow({ deck }: { deck: DeckSummary }) {
  const colors = useTheme();
  const due = deck.dueCount;
  return (
    <Pressable
      onPress={() => router.push(`/study/${deck.id}`)}
      accessibilityRole="button"
      style={({ pressed }) => [
        styles.deckRow,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.7 : 1 },
      ]}
    >
      <Layers size={20} color={colors.accent} />
      <View style={styles.deckText}>
        <Text style={[styles.deckName, { color: colors.text }]}>{deck.name}</Text>
        <Text style={[styles.deckMeta, { color: colors.textMuted }]}>
          {deck.wordCount} words · {due} due
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  scroll: { padding: 20, paddingTop: 12 },
  title: { fontSize: 28, fontWeight: '800' },
  subtitle: { fontSize: 14, marginTop: 4, marginBottom: 18 },
  allCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderRadius: 18,
    padding: 18,
    marginBottom: 24,
  },
  allText: { flex: 1 },
  allTitle: { fontSize: 18, fontWeight: '700' },
  allSub: { fontSize: 13, marginTop: 2 },
  section: { fontSize: 16, fontWeight: '700', marginBottom: 12 },
  deckRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderRadius: 14,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 14,
    marginBottom: 10,
  },
  deckText: { flex: 1 },
  deckName: { fontSize: 16, fontWeight: '600' },
  deckMeta: { fontSize: 12, marginTop: 2 },
});
