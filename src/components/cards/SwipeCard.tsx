import { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Gesture, GestureDetector } from 'react-native-gesture-handler';
import Animated, {
  Extrapolation,
  interpolate,
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';

import { AudioButton } from '@/src/components/audio/AudioButton';
import { Badge } from '@/src/components/common/Badge';
import { hapticFlip, hapticSwipe } from '@/src/utils/haptics';
import { useTheme } from '@/src/theme';
import { useSettingsStore } from '@/src/stores/settings.store';
import type { Vocabulary } from '@/src/types/models';

const SWIPE_THRESHOLD = 110;
const VELOCITY_THRESHOLD = 700;
const FLIP_DURATION = 280;

interface SwipeCardProps {
  word: Vocabulary;
  /** 0 = top card, 1+ = cards peeking behind. */
  depth: number;
  isTop: boolean;
  audioPath?: string | null;
  onSwiped: (direction: 'left' | 'right') => void;
  onLongPress?: () => void;
}

export function SwipeCard({
  word,
  depth,
  isTop,
  audioPath,
  onSwiped,
  onLongPress,
}: SwipeCardProps) {
  const colors = useTheme();
  const { width } = useWindowDimensions();
  const showRomaji = useSettingsStore((s) => s.showRomaji);
  const [flipped, setFlipped] = useState(false);
  const [exiting, setExiting] = useState(false);
  // Frame of the audio button overlay, in card coordinates — taps landing
  // inside it must not flip the card.
  const audioFrame = useRef({ x: 0, y: 0, width: 0, height: 0 });

  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const flip = useSharedValue(0);

  // <20px movement = tap (flip); >=20px = pan (swipe).
  const tap = Gesture.Tap()
    .enabled(isTop && !exiting)
    .maxDistance(20)
    .onEnd((e) => {
      const f = audioFrame.current;
      const onAudioButton =
        f.width > 0 &&
        e.x >= f.x &&
        e.x <= f.x + f.width &&
        e.y >= f.y &&
        e.y <= f.y + f.height;
      if (!onAudioButton) {
        runOnJS(hapticFlip)();
        runOnJS(setFlipped)(!flipped);
      }
    });

  const pan = Gesture.Pan()
    .enabled(isTop && !exiting)
    .minDistance(20)
    .onUpdate((e) => {
      tx.value = e.translationX;
      ty.value = e.translationY * 0.4;
    })
    .onEnd((e) => {
      const shouldSwipe =
        Math.abs(e.translationX) > SWIPE_THRESHOLD ||
        Math.abs(e.velocityX) > VELOCITY_THRESHOLD;
      if (shouldSwipe) {
        const direction = e.translationX > 0 || e.velocityX > 0 ? 'right' : 'left';
        runOnJS(hapticSwipe)();
        runOnJS(setExiting)(true);
        tx.value = withTiming(
          width * 1.6 * (direction === 'right' ? 1 : -1),
          { duration: 220 },
          (finished) => {
            if (finished) runOnJS(onSwiped)(direction);
          },
        );
        ty.value = withTiming(-80, { duration: 220 });
      } else {
        tx.value = withSpring(0);
        ty.value = withSpring(0);
      }
    });

  const longPress = Gesture.LongPress()
    .enabled(isTop && !exiting)
    .minDuration(450)
    .onStart(() => {
      if (onLongPress) runOnJS(onLongPress)();
    });

  // Long-press (hold ~450ms), tap (<20px move), and pan (>=20px move) are
  // mutually exclusive by timing/distance, so they can run simultaneously.
  const composed = Gesture.Simultaneous(longPress, Gesture.Race(tap, pan));

  const cardStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: tx.value },
      { translateY: ty.value + depth * 14 },
      { rotate: `${interpolate(tx.value, [-width, 0, width], [-14, 0, 14], Extrapolation.CLAMP)}deg` },
      { scale: 1 - depth * 0.05 },
    ],
  }));

  const frontStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(flip.value, [0, 1], [0, 180], Extrapolation.CLAMP)}deg` },
    ],
  }));

  const backStyle = useAnimatedStyle(() => ({
    transform: [
      { perspective: 1200 },
      { rotateY: `${interpolate(flip.value, [0, 1], [180, 360], Extrapolation.CLAMP)}deg` },
    ],
  }));

  // Drive flip animation when flipped state changes.
  useEffect(() => {
    flip.value = withTiming(flipped ? 1 : 0, { duration: FLIP_DURATION });
  }, [flipped, flip]);

  const reading = word.hiragana ?? word.katakana;

  return (
    <Animated.View
      style={[styles.wrapper, cardStyle, { zIndex: 100 - depth }]}
      pointerEvents={isTop ? 'auto' : 'none'}
    >
      <GestureDetector gesture={composed}>
        <View style={styles.gestureArea}>
          {/* Front */}
          <Animated.View
            style={[
              styles.face,
              frontStyle,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.topRow}>
              {word.jlptLevel ? <Badge label={word.jlptLevel} /> : null}
              {word.partOfSpeech ? <Badge label={word.partOfSpeech} /> : null}
            </View>
            <View style={styles.center}>
              <Text style={[styles.japanese, { color: colors.text }]}>{word.japanese}</Text>
              {reading ? (
                <Text style={[styles.reading, { color: colors.textSecondary }]}>{reading}</Text>
              ) : null}
              {showRomaji && word.romaji ? (
                <Text style={[styles.romaji, { color: colors.textMuted }]}>{word.romaji}</Text>
              ) : null}
            </View>
            <View style={styles.bottomRow}>
              <Text style={[styles.hint, { color: colors.textMuted }]}>Tap to flip</Text>
            </View>
          </Animated.View>

          {/* Back */}
          <Animated.View
            style={[
              styles.face,
              backStyle,
              { backgroundColor: colors.card, borderColor: colors.border },
            ]}
          >
            <View style={styles.topRow}>
              <Badge label="Answer" color={colors.accentSoft} />
            </View>
            <View style={styles.center}>
              <Text style={[styles.meaning, { color: colors.text }]}>{word.meaning}</Text>
              {word.exampleJapanese ? (
                <View style={styles.example}>
                  <Text style={[styles.exampleJa, { color: colors.text }]}>
                    {word.exampleJapanese}
                  </Text>
                  {word.exampleEnglish ? (
                    <Text style={[styles.exampleEn, { color: colors.textSecondary }]}>
                      {word.exampleEnglish}
                    </Text>
                  ) : null}
                </View>
              ) : null}
              {word.notes ? (
                <Text style={[styles.notes, { color: colors.textMuted }]} numberOfLines={4}>
                  {word.notes}
                </Text>
              ) : null}
            </View>
            <Text style={[styles.hint, { color: colors.textMuted }]}>Swipe for next</Text>
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Audio button sits outside the gesture area so pressing it
          plays audio without flipping the card. Front side only. */}
      {isTop ? (
        <View
          style={styles.audioOverlay}
          pointerEvents="box-none"
          onLayout={(e) => {
            audioFrame.current = e.nativeEvent.layout;
          }}
        >
          {!flipped ? (
            <AudioButton text={word.japanese} audioPath={audioPath} size={44} />
          ) : null}
        </View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
  },
  face: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    backfaceVisibility: 'hidden',
    shadowOpacity: 0.12,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 4,
  },
  topRow: {
    flexDirection: 'row',
    gap: 8,
    minHeight: 24,
    padding: 24,
    paddingBottom: 0,
  },
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
  },
  bottomRow: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingBottom: 28,
  },
  gestureArea: { flex: 1 },
  audioOverlay: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 30,
    alignItems: 'center',
  },
  japanese: { fontSize: 44, fontWeight: '700', letterSpacing: 1, textAlign: 'center' },
  reading: { fontSize: 20, marginTop: 10 },
  romaji: { fontSize: 15, marginTop: 6, fontStyle: 'italic' },
  meaning: { fontSize: 26, fontWeight: '700', textAlign: 'center' },
  example: { marginTop: 18, alignItems: 'center' },
  exampleJa: { fontSize: 17, textAlign: 'center' },
  exampleEn: { fontSize: 14, marginTop: 4, fontStyle: 'italic', textAlign: 'center' },
  notes: { fontSize: 13, marginTop: 14, textAlign: 'center' },
  hint: { fontSize: 12, textAlign: 'center' },
});
