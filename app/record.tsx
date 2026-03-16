import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert, Platform } from 'react-native';
import { useRouter } from 'expo-router';
import { saveLecture } from '@/lib/storage';
import { Colors, Spacing, FontSize, BorderRadius } from '@/constants/theme';
import type { Lecture } from '@/types';
import type { ChunkedRecorder } from '@/lib/audio.native';

function formatTime(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  const pad = (n: number) => n.toString().padStart(2, '0');
  return `${pad(h)}:${pad(m)}:${pad(s)}`;
}

function WebNotSupported() {
  return (
    <View style={styles.webUnsupported}>
      <Text style={styles.webUnsupportedIcon}>📱</Text>
      <Text style={styles.webUnsupportedTitle}>iOS & Android only</Text>
      <Text style={styles.webUnsupportedText}>
        Audio recording requires a native device. Please open this app on your iPhone or Android phone.
      </Text>
    </View>
  );
}

function NativeRecorder() {
  const router = useRouter();
  const [isRecording, setIsRecording] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [chunkCount, setChunkCount] = useState(0);
  const recorderRef = useRef<ChunkedRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lectureIdRef = useRef(Date.now().toString(36) + Math.random().toString(36).slice(2, 8));

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, []);

  async function handleStart() {
    try {
      // Dynamically require so the native module is never loaded on web
      const { createChunkedRecorder } = require('@/lib/audio');
      const recorder: ChunkedRecorder = createChunkedRecorder(lectureIdRef.current);
      recorderRef.current = recorder;
      await recorder.start();
      setIsRecording(true);

      timerRef.current = setInterval(() => {
        setElapsed(recorder.getElapsedMs());
        setChunkCount(recorder.getChunkCount());
      }, 500);
    } catch (err: any) {
      Alert.alert('Recording Error', err.message ?? 'Failed to start recording');
    }
  }

  async function handleStop() {
    if (!recorderRef.current) return;

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    try {
      const chunkPaths = await recorderRef.current.stop();
      const finalElapsed = recorderRef.current.getElapsedMs();
      setIsRecording(false);

      if (chunkPaths.length === 0) {
        Alert.alert('No Audio', 'No audio was recorded.');
        return;
      }

      const lecture: Lecture = {
        id: lectureIdRef.current,
        title: `Lecture ${new Date().toLocaleDateString()}`,
        date: new Date().toISOString(),
        duration: finalElapsed,
        status: 'recorded',
        chunkCount: chunkPaths.length,
      };

      await saveLecture(lecture);
      router.replace(`/processing?id=${lecture.id}`);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to stop recording');
    }
  }

  return (
    <View style={styles.container}>
      <View style={styles.timerContainer}>
        <Text style={styles.timer}>{formatTime(elapsed)}</Text>
        {isRecording && (
          <View style={styles.chunkInfo}>
            <View style={styles.liveDot} />
            <Text style={styles.chunkText}>
              Chunk {chunkCount} · Recording
            </Text>
          </View>
        )}
      </View>

      <View style={styles.controls}>
        {!isRecording ? (
          <TouchableOpacity style={styles.recordButton} onPress={handleStart}>
            <View style={styles.recordInner} />
          </TouchableOpacity>
        ) : (
          <TouchableOpacity style={styles.stopButton} onPress={handleStop}>
            <View style={styles.stopInner} />
          </TouchableOpacity>
        )}
        <Text style={styles.hint}>
          {isRecording ? 'Tap to stop recording' : 'Tap to start recording'}
        </Text>
      </View>
    </View>
  );
}

export default function RecordScreen() {
  if (Platform.OS === 'web') return <WebNotSupported />;
  return <NativeRecorder />;
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  timerContainer: {
    alignItems: 'center',
    marginBottom: Spacing.xxl,
  },
  timer: {
    fontSize: 56,
    fontWeight: '200',
    color: Colors.text,
    fontVariant: ['tabular-nums'],
  },
  chunkInfo: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  liveDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.recording,
    marginRight: Spacing.sm,
  },
  chunkText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  controls: {
    alignItems: 'center',
  },
  recordButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 4,
    borderColor: Colors.recording,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  recordInner: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: Colors.recording,
  },
  stopButton: {
    width: 88,
    height: 88,
    borderRadius: 44,
    borderWidth: 4,
    borderColor: Colors.recording,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: Spacing.md,
  },
  stopInner: {
    width: 32,
    height: 32,
    borderRadius: 4,
    backgroundColor: Colors.recording,
  },
  hint: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  webUnsupported: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  webUnsupportedIcon: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  webUnsupportedTitle: {
    fontSize: FontSize.xl,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  webUnsupportedText: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    lineHeight: 24,
  },
});
