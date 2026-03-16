import { useState, useEffect, useRef } from 'react';
import { View, Text, StyleSheet, ActivityIndicator } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { Paths, Directory, File } from 'expo-file-system';
import { documentDirectory } from 'expo-file-system/legacy';
import { getLecture, saveLecture, getSettings } from '@/lib/storage';
import { transcribeChunks, summarizeTranscript } from '@/lib/openai';
import { generatePdf } from '@/lib/pdf';
import { Colors, Spacing, FontSize, BorderRadius } from '@/constants/theme';
import type { Lecture, TranscriptionProgress } from '@/types';

export default function ProcessingScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const [statusText, setStatusText] = useState('Preparing…');
  const [detail, setDetail] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const started = useRef(false);

  useEffect(() => {
    if (started.current || !id) return;
    started.current = true;
    processLecture(id);
  }, [id]);

  async function processLecture(lectureId: string) {
    try {
      const lecture = await getLecture(lectureId);
      if (!lecture) throw new Error('Lecture not found');

      const settings = await getSettings();
      if (!settings.openaiApiKey) throw new Error('API key not configured');

      const chunkDir = new Directory(Paths.document, 'lectures', lectureId);
      if (!chunkDir.exists) throw new Error('No audio chunks found');

      const entries = chunkDir.list();
      const sortedFiles = entries
        .filter((e): e is File => e instanceof File && e.name.endsWith('.m4a'))
        .sort((a, b) => a.name.localeCompare(b.name));

      if (sortedFiles.length === 0) throw new Error('No audio chunks found');

      // Build file:// URIs with legacy documentDirectory so FormData gets a URI
      // the native layer can read (new expo-file-system File.uri can differ by platform).
      const docDir = documentDirectory ?? '';
      const chunkPaths = sortedFiles.map(
        (f) => `${docDir}lectures/${lectureId}/${f.name}`
      );

      await updateLecture(lecture, { status: 'transcribing' });
      setStatusText('Transcribing audio…');

      const transcript = await transcribeChunks(
        settings.openaiApiKey,
        chunkPaths,
        (p) => {
          setDetail(`Chunk ${p.currentChunk} of ${p.totalChunks}`);
        }
      );

      await updateLecture(lecture, { status: 'summarizing', transcript });
      setStatusText('Generating notes…');
      setDetail('This may take a moment');

      const notes = await summarizeTranscript(
        settings.openaiApiKey,
        transcript,
        (p) => {
          if (p.phase === 'generating_pdf') setStatusText('Creating PDF…');
        }
      );

      const title = extractTitle(notes) ?? lecture.title;
      await updateLecture(lecture, { status: 'completed', notes, title });

      setStatusText('Creating PDF…');
      setDetail('');

      const pdfUri = await generatePdf(lectureId, title, lecture.date, notes);
      // Re-fetch so we don't overwrite the saved notes/title with the stale in-memory lecture
      const updated = await getLecture(lectureId);
      if (updated) await updateLecture(updated, { pdfUri });

      router.replace(`/lecture/${lectureId}`);
    } catch (err: any) {
      const msg = err.message ?? 'An unknown error occurred';
      setErrorMsg(msg);
      setStatusText('Error');
      setDetail('');

      const lecture = await getLecture(lectureId);
      if (lecture) {
        await updateLecture(lecture, { status: 'error', errorMessage: msg });
      }
    }
  }

  async function updateLecture(lecture: Lecture, updates: Partial<Lecture>) {
    await saveLecture({ ...lecture, ...updates });
  }

  function extractTitle(notes: string): string | null {
    const match = notes.match(/^#\s+(.+)$/m);
    return match ? match[1].trim() : null;
  }

  return (
    <View style={styles.container}>
      <ActivityIndicator
        size="large"
        color={errorMsg ? Colors.error : Colors.primary}
        style={styles.spinner}
      />
      <Text style={[styles.status, errorMsg ? styles.errorStatus : null]}>
        {statusText}
      </Text>
      {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      {errorMsg ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMsg}</Text>
          <Text
            style={styles.errorLink}
            onPress={() => router.replace('/')}
          >
            Go back to lectures
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.xl,
  },
  spinner: {
    marginBottom: Spacing.lg,
  },
  status: {
    fontSize: FontSize.xl,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.sm,
  },
  errorStatus: {
    color: Colors.error,
  },
  detail: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  errorBox: {
    marginTop: Spacing.lg,
    backgroundColor: Colors.errorLight,
    borderRadius: BorderRadius.md,
    padding: Spacing.lg,
    alignItems: 'center',
    width: '100%',
  },
  errorText: {
    fontSize: FontSize.sm,
    color: Colors.error,
    textAlign: 'center',
    marginBottom: Spacing.md,
  },
  errorLink: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '600',
  },
});
