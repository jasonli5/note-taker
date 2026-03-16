import {
  AudioModule,
  setAudioModeAsync,
  requestRecordingPermissionsAsync,
  IOSOutputFormat,
  AudioQuality,
} from 'expo-audio';
import { Paths, File, Directory } from 'expo-file-system';
import { CHUNK_DURATION_MS } from '@/constants/prompts';

// Speech-optimized preset: 16 kHz mono AAC in m4a. Whisper and most speech APIs
// decode this reliably; 44.1 kHz stereo from HIGH_QUALITY can produce m4a that
// some decoders reject as "corrupted or unsupported".
const SPEECH_RECORDING_OPTIONS = {
  extension: '.m4a',
  sampleRate: 16000,
  numberOfChannels: 1,
  bitRate: 64000,
  android: {
    outputFormat: 'mpeg4' as const,
    audioEncoder: 'aac' as const,
  },
  ios: {
    outputFormat: IOSOutputFormat.MPEG4AAC,
    audioQuality: AudioQuality.MEDIUM,
    linearPCMBitDepth: 16,
    linearPCMIsBigEndian: false,
    linearPCMIsFloat: false,
  },
  web: {
    mimeType: 'audio/webm',
    bitsPerSecond: 64000,
  },
};

export interface ChunkedRecorder {
  start: () => Promise<void>;
  stop: () => Promise<string[]>;
  getElapsedMs: () => number;
  getChunkCount: () => number;
  isRecording: () => boolean;
}

export function createChunkedRecorder(lectureId: string): ChunkedRecorder {
  let recorder: InstanceType<typeof AudioModule.AudioRecorder> | null = null;
  let chunkPaths: string[] = [];
  let chunkIndex = 0;
  let startTime = 0;
  let chunkTimer: ReturnType<typeof setTimeout> | null = null;
  let active = false;

  const chunkDir = new Directory(Paths.document, 'lectures', lectureId);

  function ensureDir() {
    // Create intermediate directories in order — Directory.create() requires parent to exist
    const lecturesDir = new Directory(Paths.document, 'lectures');
    if (!lecturesDir.exists) lecturesDir.create();
    if (!chunkDir.exists) chunkDir.create();
  }

  async function startChunk() {
    const rec = new AudioModule.AudioRecorder(SPEECH_RECORDING_OPTIONS);
    await rec.prepareToRecordAsync();
    rec.record();
    recorder = rec;

    chunkTimer = setTimeout(async () => {
      if (active) await rotateChunk();
    }, CHUNK_DURATION_MS);
  }

  async function stopChunk(): Promise<string | null> {
    if (chunkTimer) {
      clearTimeout(chunkTimer);
      chunkTimer = null;
    }
    if (!recorder) return null;

    try {
      await recorder.stop();
    } catch {
      // already stopped
    }

    const uri = recorder.uri;
    recorder = null;

    if (!uri) return null;

    const destFile = new File(chunkDir, `chunk_${chunkIndex}.m4a`);
    new File(uri).move(destFile);

    chunkIndex++;
    chunkPaths.push(destFile.uri);
    return destFile.uri;
  }

  async function rotateChunk() {
    await stopChunk();
    await startChunk();
  }

  return {
    async start() {
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });

      const { granted } = await requestRecordingPermissionsAsync();
      if (!granted) throw new Error('Microphone permission not granted');

      ensureDir();
      chunkPaths = [];
      chunkIndex = 0;
      startTime = Date.now();
      active = true;
      await startChunk();
    },

    async stop() {
      active = false;
      await stopChunk();
      await setAudioModeAsync({ allowsRecording: false });
      return chunkPaths;
    },

    getElapsedMs() {
      if (!startTime) return 0;
      return Date.now() - startTime;
    },

    getChunkCount() {
      return active ? chunkPaths.length + 1 : chunkPaths.length;
    },

    isRecording() {
      return active;
    },
  };
}

export function cleanupLectureAudio(lectureId: string): void {
  const dir = new Directory(Paths.document, 'lectures', lectureId);
  if (dir.exists) dir.delete();
}
