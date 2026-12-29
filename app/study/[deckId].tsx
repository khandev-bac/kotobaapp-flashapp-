import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { ChevronLeft, ChevronRight, CircleCheck, LogOut, Shuffle } from 'lucide-react-native';

import { Button } from '@/src/components/common/Button';
import { EmptyState } from '@/src/components/common/EmptyState';
import { Loading } from '@/src/components/common/Loading';
import { Flashcard } from '@/src/components/flashcard/Flashcard';
import { useStudySession } from '@/src/features/study/useStudySession';
import { useTheme } from '@/src/theme';
import { REVIEW_RATINGS, type Rating } from '@/src/types/models';
import { audioService } from '@/src/services/audio.service';

const RATINGS: { rating: Rating; label: string; color: string; bg: string }[] = [
  { rating: REVIEW_RATINGS.AGAIN, label: 'Again', color: '#B3261E', bg: '#FDECEA' },
  { rating: REVIEW_RATINGS.HARD, label: 'Hard', color: '#B26A00', bg: '#FFF4DC' },
  { rating: REVIEW_RATINGS.GOOD, label: 'Good', color: '#2E7D32', bg: '#E8F5E9' },
  { rating: REVIEW_RATINGS.EASY, label: 'Easy', color: '#1D4ED8', bg: '#E8EEFD' },
];

export default function StudySessionScreen() {
  const { deckId } = useLocalSearchParams<{ deckId: string }>();
  const colors = useTheme();
  const session = useStudySession(deckId === 'all' ? undefined : deckId, true);

  useEffect(() => {
    return () => {
      void audioService.stopAll();
    };
  }, []);

  if (session.loading) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <Loading label="Preparing your session…" />
      </View>
    );
  }

  if (session.error) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <EmptyState title="Something went wrong" message={session.error} />
        <View style={styles.centerBtn}>
          <Button title="Exit" variant="ghost" onPress={() => router.back()} />
        </View>
      </View>
    );
  }

  if (session.finished || !session.current) {
    return (
      <View style={[styles.screen, { backgroundColor: colors.background }]}>
        <View style={styles.summary}>
          <EmptyState
            icon={CircleCheck}
            title="Session complete!"
            message={
              session.reviewedCount > 0
                ? `You reviewed ${session.reviewedCount} card${session.reviewedCount === 1 ? '' : 's'}. Great work!`
                : 'Nothing was due right now. Check back later.'
            }
          />
          <View style={styles.summaryActions}>
            {session.reviewedCount > 0 ? (
              <Button title="Study again" variant="secondary" onPress={() => void session.restart()} />
            ) : null}
            <Button title="Done" onPress={() => router.back()} />
          </View>
        </View>
      </View>
    );
  }

  const { current, flipped, progress } = session;

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {/* Header */}
      <View style={styles.header}>
        <Pressable
          onPress={() => {
            void audioService.stopAll();
            router.back();
          }}
          accessibilityLabel="Exit study session"
          style={styles.headerBtn}
          hitSlop={8}
        >
          <LogOut size={20} color={colors.text} />
        </Pressable>
        <View style={styles.progressWrap}>
          <View style={[styles.progressTrack, { backgroundColor: colors.surfaceAlt }]}>
            <View
              style={[
                styles.progressFill,
                {
                  width: `${(progress.current / Math.max(1, progress.total)) * 100}%`,
                  backgroundColor: colors.accent,
                },
              ]}
            />
          </View>
          <Text style={[styles.progressText, { color: colors.textMuted }]}>
            {progress.current} / {progress.total}
          </Text>
        </View>
        <View style={styles.headerActions}>
          <Pressable onPress={session.previous} accessibilityLabel="Previous card" style={styles.headerBtn} hitSlop={8} disabled={session.index === 0}>
            <ChevronLeft size={20} color={session.index === 0 ? colors.textMuted : colors.text} />
          </Pressable>
          <Pressable onPress={session.next} accessibilityLabel="Next card" style={styles.headerBtn} hitSlop={8}>
            <ChevronRight size={20} color={colors.text} />
          </Pressable>
          <Pressable onPress={session.reshuffle} accessibilityLabel="Shuffle remaining cards" style={styles.headerBtn} hitSlop={8}>
            <Shuffle size={18} color={colors.text} />
          </Pressable>
        </View>
      </View>

      <View style={styles.cardArea}>
        <Flashcard
          key={current.vocabularyId}
          card={current}
          flipped={flipped}
          onFlip={session.flip}
          audioPath={current.audioPath}
        />
      </View>

      {flipped ? (
        <View style={styles.ratingRow}>
          {RATINGS.map(({ rating, label, color, bg }) => (
            <Pressable
              key={rating}
              onPress={() => void session.rate(rating)}
              accessibilityRole="button"
              accessibilityLabel={`Rate ${label}`}
              style={({ pressed }) => [
                styles.ratingBtn,
                { backgroundColor: bg, opacity: pressed ? 0.7 : 1 },
              ]}
            >
              <Text style={[styles.ratingLabel, { color }]}>{label}</Text>
            </Pressable>
          ))}
        </View>
      ) : (
        <View style={styles.ratingRow}>
          <Button title="Show answer" onPress={session.flip} style={{ flex: 1 }} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, paddingTop: 8 },
  centerBtn: { alignItems: 'center', marginTop: 16 },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 16, paddingVertical: 8, gap: 8 },
  headerBtn: { padding: 8 },
  headerActions: { flexDirection: 'row', alignItems: 'center' },
  progressWrap: { flex: 1, alignItems: 'center' },
  progressTrack: { height: 6, borderRadius: 3, width: '100%', overflow: 'hidden' },
  progressFill: { height: '100%', borderRadius: 3 },
  progressText: { fontSize: 12, marginTop: 4, fontWeight: '600' },
  cardArea: { flex: 1, paddingHorizontal: 20, justifyContent: 'center' },
  ratingRow: { flexDirection: 'row', gap: 10, paddingHorizontal: 20, paddingBottom: 28, paddingTop: 8 },
  ratingBtn: { flex: 1, borderRadius: 14, paddingVertical: 16, alignItems: 'center' },
  ratingLabel: { fontSize: 15, fontWeight: '800' },
  summary: { flex: 1, justifyContent: 'center', paddingHorizontal: 20 },
  summaryActions: { gap: 12, marginTop: 16 },
});
