import type { ChunkedRecorder } from './audio.native';

export type { ChunkedRecorder };

export function createChunkedRecorder(_lectureId: string): ChunkedRecorder {
  return {
    async start() {
      throw new Error('Audio recording is not supported on web. Please use the iOS or Android app.');
    },
    async stop() {
      return [];
    },
    getElapsedMs() {
      return 0;
    },
    getChunkCount() {
      return 0;
    },
    isRecording() {
      return false;
    },
  };
}

export function cleanupLectureAudio(_lectureId: string): void {
  // no-op on web
}
