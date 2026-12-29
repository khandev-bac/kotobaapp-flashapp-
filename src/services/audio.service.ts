import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';
import * as Speech from 'expo-speech';
import { Directory, File, Paths } from 'expo-file-system';

import { attachAudio } from '@/src/database/repositories/audio.repository';
import type { Database } from '@/src/database/types';
import type { AudioAsset, AudioSource } from '@/src/types/models';
import { uuid } from '@/src/utils/id';

export const AUDIO_DIR = 'audio';

const audioDir = new Directory(Paths.document, AUDIO_DIR);

export function ensureAudioDirectory(): Directory {
  audioDir.create({ intermediates: true, idempotent: true });
  return audioDir;
}

/** Resolve a stored relative path (e.g. "audio/x.m4a") to a File in the document dir. */
export function resolveAudioFile(localPath: string): File {
  return new File(Paths.document, ...localPath.split('/'));
}

export function audioFileExists(localPath: string): boolean {
  try {
    return resolveAudioFile(localPath).info().exists;
  } catch {
    return false;
  }
}

export interface JapaneseVoice {
  id: string;
  name: string;
  language: string;
  quality?: string;
}

class AudioService {
  private player: AudioPlayer | null = null;
  private ttsActive = false;

  async init(): Promise<void> {
    try {
      await setAudioModeAsync({ playsInSilentMode: true });
    } catch {
      // Non-fatal: playback may still work.
    }
  }

  /** Stop any ongoing playback or speech. */
  async stopAll(): Promise<void> {
    this.ttsActive = false;
    Speech.stop();
    try {
      this.player?.pause();
      this.player?.remove();
    } catch {
      // ignore
    }
    this.player = null;
  }

  /** Speak Japanese text via the device TTS engine. */
  speakJapanese(
    text: string,
    options: { rate?: number; voiceId?: string | null; slow?: boolean } = {},
  ): void {
    if (!text.trim()) return;
    void this.stopAll().then(() => {
      this.ttsActive = true;
      Speech.speak(text, {
        language: 'ja-JP',
        rate: options.slow ? Math.min(options.rate ?? 1, 0.6) : (options.rate ?? 1),
        voice: options.voiceId ?? undefined,
        onDone: () => {
          this.ttsActive = false;
        },
        onStopped: () => {
          this.ttsActive = false;
        },
        onError: () => {
          this.ttsActive = false;
        },
      });
    });
  }

  isSpeaking(): boolean {
    return this.ttsActive;
  }

  /** Play a local audio file (absolute file:// URI or relative stored path). */
  async playFile(source: string): Promise<boolean> {
    const uri = source.startsWith('file') || source.startsWith('content')
      ? source
      : resolveAudioFile(source).uri;
    await this.stopAll();
    try {
      const file = resolveAudioFile(source);
      if (!source.startsWith('file') && !source.startsWith('content') && !file.info().exists) {
        return false;
      }
      const player = createAudioPlayer({ uri });
      this.player = player;
      player.play();
      return true;
    } catch {
      this.player = null;
      return false;
    }
  }

  pause(): void {
    try {
      this.player?.pause();
    } catch {
      // ignore
    }
  }

  resume(): void {
    try {
      this.player?.play();
    } catch {
      // ignore
    }
  }

  getPlaybackPosition(): { currentTime: number; duration: number; playing: boolean } | null {
    const p = this.player;
    if (!p) return null;
    try {
      const status = p.currentStatus;
      return {
        currentTime: status.currentTime,
        duration: status.duration,
        playing: status.playing,
      };
    } catch {
      return null;
    }
  }

  async listJapaneseVoices(): Promise<JapaneseVoice[]> {
    try {
      const voices = await Speech.getAvailableVoicesAsync();
      return voices
        .filter((v) => v.language?.toLowerCase().startsWith('ja'))
        .map((v) => ({
          id: v.identifier,
          name: v.name,
          language: v.language,
          quality: v.quality,
        }));
    } catch {
      return [];
    }
  }
}

export const audioService = new AudioService();

/**
 * Copy an audio file from an arbitrary URI (document picker, recorder output)
 * into the app's persistent audio directory and register it in the database.
 * Returns the created AudioAsset, or null on failure.
 */
export async function importAudioToVocabulary(
  db: Database,
  vocabularyId: string,
  sourceUri: string,
  source: AudioSource,
  mimeType?: string | null,
): Promise<AudioAsset | null> {
  try {
    ensureAudioDirectory();
    const ext = guessExtension(sourceUri, mimeType);
    const fileName = `${uuid()}${ext}`;
    const dest = new File(audioDir, fileName);
    const src = new File(sourceUri);
    await src.copy(dest, { overwrite: true });
    const relativePath = `${AUDIO_DIR}/${fileName}`;
    return await attachAudio(db, {
      vocabularyId,
      localPath: relativePath,
      mimeType: mimeType ?? null,
      source,
    });
  } catch {
    return null;
  }
}

export async function deleteAudioFile(localPath: string): Promise<void> {
  try {
    const file = resolveAudioFile(localPath);
    if (file.info().exists) file.delete();
  } catch {
    // best-effort cleanup
  }
}

function guessExtension(uri: string, mimeType?: string | null): string {
  const fromMime = mimeType?.includes('mp4') || mimeType?.includes('m4a')
    ? '.m4a'
    : mimeType?.includes('mpeg') || mimeType?.includes('mp3')
      ? '.mp3'
      : mimeType?.includes('wav')
        ? '.wav'
        : null;
  if (fromMime) return fromMime;
  const match = /\.([a-zA-Z0-9]{2,5})(?:\?|$)/.exec(uri);
  return match ? `.${match[1].toLowerCase()}` : '.m4a';
}
