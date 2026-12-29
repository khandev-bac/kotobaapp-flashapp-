import { useState } from 'react';
import { Pressable, StyleSheet } from 'react-native';
import { Play, Square, Turtle, Volume2 } from 'lucide-react-native';

import { useTheme } from '@/src/theme';
import { audioService } from '@/src/services/audio.service';
import { useSettingsStore } from '@/src/stores/settings.store';

interface AudioButtonProps {
  /** Japanese text for TTS playback. */
  text: string;
  /** Optional local audio file (relative path) — takes priority over TTS. */
  audioPath?: string | null;
  size?: number;
}

/**
 * Pronunciation button. Plays attached local audio when present,
 * otherwise falls back to device Japanese TTS (slow playback via the turtle button).
 */
export function AudioButton({ text, audioPath, size = 40 }: AudioButtonProps) {
  const colors = useTheme();
  const ttsRate = useSettingsStore((s) => s.ttsRate);
  const ttsVoiceId = useSettingsStore((s) => s.ttsVoiceId);
  const [mode, setMode] = useState<'idle' | 'playing' | 'speaking'>('idle');

  const hasAudio = Boolean(audioPath);

  const play = async (slow = false) => {
    if (mode !== 'idle') {
      await audioService.stopAll();
      setMode('idle');
      return;
    }
    if (hasAudio && audioPath) {
      setMode('playing');
      const ok = await audioService.playFile(audioPath);
      if (!ok) {
        setMode('idle');
        return;
      }
      const started = Date.now();
      const tick = () => {
        const status = audioService.getPlaybackPosition();
        if (!status || (!status.playing && Date.now() - started > 300)) {
          setMode('idle');
          return;
        }
        setTimeout(tick, 400);
      };
      setTimeout(tick, 400);
    } else {
      setMode('speaking');
      audioService.speakJapanese(text, {
        rate: ttsRate,
        voiceId: ttsVoiceId,
        slow,
      });
      setTimeout(
        () => setMode('idle'),
        Math.min(8000, text.length * 350 + 1500),
      );
    }
  };

  const Icon = mode === 'idle' ? Play : mode === 'playing' ? Square : Volume2;
  return (
    <>
      <Pressable
        onPress={() => void play(false)}
        accessibilityRole="button"
        accessibilityLabel={
          hasAudio ? 'Play pronunciation' : 'Play pronunciation (use turtle for slow)'
        }
        style={({ pressed }) => [
          styles.btn,
          {
            width: size,
            height: size,
            borderRadius: size / 2,
            backgroundColor: colors.accentSoft,
            opacity: pressed ? 0.7 : 1,
          },
        ]}
      >
        <Icon
          size={size * 0.45}
          color={colors.accent}
          fill={mode === 'idle' ? colors.accent : 'none'}
        />
      </Pressable>
      {!hasAudio ? (
        <Pressable
          onPress={() => void play(true)}
          accessibilityRole="button"
          accessibilityLabel="Play pronunciation slowly"
          style={styles.slow}
          hitSlop={8}
        >
          <Turtle size={18} color={colors.textMuted} />
        </Pressable>
      ) : null}
    </>
  );
}

const styles = StyleSheet.create({
  btn: { alignItems: 'center', justifyContent: 'center' },
  slow: { marginLeft: 8, padding: 4 },
});
