import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Extrapolation,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';

import { Badge } from '@/src/components/common/Badge';
import { useTheme } from '@/src/theme';
import type { DueCard } from '@/src/database/repositories/review.repository';
import { useSettingsStore } from '@/src/stores/settings.store';
import { AudioButton } from '@/src/components/audio/AudioButton';

const FLIP_DURATION = 280;

interface FlashcardProps {
  card: DueCard;
  flipped: boolean;
  onFlip: () => void;
  audioPath?: string | null;
  showMeaningHint?: boolean;
}

export function Flashcard({ card, flipped, onFlip, audioPath }: FlashcardProps) {
  const colors = useTheme();
  const showRomaji = useSettingsStore((s) => s.showRomaji);
  const progress = useSharedValue(flipped ? 1 : 0);

  useEffect(() => {
    progress.value = withTiming(flipped ? 1 : 0, { duration: FLIP_DURATION });
  }, [flipped, progress]);

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      {
        rotateY: `${interpolate(progress.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));

  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      {
        rotateY: `${interpolate(progress.value, [0, 1], [180, 360], Extrapolation.CLAMP)}deg`,
      },
    ],
  }));

  const reading = card.hiragana ?? card.katakana;

  return (
    <View style={styles.container}>
      {/* Front face */}
      <Animated.View
        style={[
          styles.face,
          frontStyle,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        pointerEvents={flipped ? 'none' : 'auto'}
      >
        <Pressable onPress={onFlip} style={styles.faceInner} accessibilityLabel="Flashcard front. Tap to reveal answer.">
          <View style={styles.topRow}>
            {card.jlptLevel ? <Badge label={card.jlptLevel} /> : null}
            {card.isNew ? <Badge label="NEW" color={colors.success} /> : null}
          </View>
          <View style={styles.center}>
            <Text style={[styles.japanese, { color: colors.text }]}>{card.japanese}</Text>
            {reading ? (
              <Text style={[styles.reading, { color: colors.textSecondary }]}>{reading}</Text>
            ) : null}
            {showRomaji && card.romaji ? (
              <Text style={[styles.romaji, { color: colors.textMuted }]}>{card.romaji}</Text>
            ) : null}
          </View>
          <View style={styles.bottomRow}>
            <AudioButton text={card.japanese} audioPath={audioPath} size={44} />
            <Text style={[styles.hint, { color: colors.textMuted }]}>Tap to reveal</Text>
          </View>
        </Pressable>
      </Animated.View>

      {/* Back face */}
      <Animated.View
        style={[
          styles.face,
          backStyle,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
        pointerEvents={flipped ? 'auto' : 'none'}
      >
        <Pressable onPress={onFlip} style={styles.faceInner} accessibilityLabel="Flashcard back. Tap to flip back.">
          <View style={styles.topRow}>
            {card.partOfSpeech ? <Badge label={card.partOfSpeech} /> : null}
          </View>
          <View style={styles.center}>
            <Text style={[styles.meaning, { color: colors.text }]}>{card.meaning}</Text>
            {card.exampleJapanese ? (
              <View style={styles.example}>
                <Text style={[styles.exampleJa, { color: colors.text }]}>
                  {card.exampleJapanese}
                </Text>
                {card.exampleEnglish ? (
                  <Text style={[styles.exampleEn, { color: colors.textSecondary }]}>
                    {card.exampleEnglish}
                  </Text>
                ) : null}
              </View>
            ) : null}
            {card.notes ? (
              <Text style={[styles.notes, { color: colors.textMuted }]}>{card.notes}</Text>
            ) : null}
          </View>
          <Text style={[styles.hint, { color: colors.textMuted }]}>Tap to flip back</Text>
        </Pressable>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { height: 380, marginVertical: 8 },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    backfaceVisibility: 'hidden',
    shadowOpacity: 0.1,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  faceInner: { flex: 1, padding: 24, justifyContent: 'space-between' },
  topRow: { flexDirection: 'row', gap: 8, minHeight: 24 },
  center: { alignItems: 'center', flex: 1, justifyContent: 'center' },
  bottomRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center' },
  japanese: { fontSize: 44, fontWeight: '700', letterSpacing: 1 },
  reading: { fontSize: 20, marginTop: 10 },
  romaji: { fontSize: 15, marginTop: 6, fontStyle: 'italic' },
  meaning: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  example: { marginTop: 18, alignItems: 'center' },
  exampleJa: { fontSize: 17 },
  exampleEn: { fontSize: 14, marginTop: 4, fontStyle: 'italic' },
  notes: { fontSize: 13, marginTop: 14, textAlign: 'center' },
  hint: { fontSize: 12, textAlign: 'center', marginTop: 8 },
});
