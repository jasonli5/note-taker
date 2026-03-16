import { useState, useEffect } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  TouchableOpacity,
  Alert,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import Markdown from 'react-native-markdown-display';
import { getLecture } from '@/lib/storage';
import { sharePdf } from '@/lib/pdf';
import { Colors, Spacing, FontSize, BorderRadius } from '@/constants/theme';
import type { Lecture } from '@/types';

export default function LectureDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [lecture, setLecture] = useState<Lecture | null>(null);
  const [showTranscript, setShowTranscript] = useState(false);

  useEffect(() => {
    if (id) getLecture(id).then(setLecture);
  }, [id]);

  async function handleShare() {
    if (!lecture?.pdfUri) {
      Alert.alert('Error', 'PDF not available');
      return;
    }
    try {
      await sharePdf(lecture.pdfUri);
    } catch (err: any) {
      Alert.alert('Error', err.message ?? 'Failed to share PDF');
    }
  }

  if (!lecture) {
    return (
      <View style={styles.center}>
        <Text style={styles.loading}>Loading…</Text>
      </View>
    );
  }

  const dateStr = new Date(lecture.date).toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });

  const hasNotes =
    lecture.notes && lecture.notes.trim().length > 0;
  const notesContent = hasNotes
    ? lecture.notes!
    : 'No notes were generated for this lecture.';

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
      >
        <Text style={styles.title}>{lecture.title}</Text>
        <Text style={styles.date}>{dateStr}</Text>

        <View style={styles.notesContainer}>
          <Text style={styles.sectionHeader}>Notes</Text>
          {hasNotes ? (
            <View style={styles.markdownWrapper}>
              <Markdown style={markdownStyles}>{notesContent}</Markdown>
            </View>
          ) : (
            <Text style={styles.notesText}>{notesContent}</Text>
          )}
        </View>

        {lecture.transcript ? (
          <View style={styles.transcriptSection}>
            <TouchableOpacity
              style={styles.toggleButton}
              onPress={() => setShowTranscript(!showTranscript)}
            >
              <Text style={styles.toggleText}>
                {showTranscript ? 'Hide Transcript' : 'Show Transcript'}
              </Text>
            </TouchableOpacity>
            {showTranscript && (
              <View style={styles.transcriptBox}>
                <Text style={styles.transcriptText}>{lecture.transcript}</Text>
              </View>
            )}
          </View>
        ) : null}
      </ScrollView>

      {lecture.pdfUri ? (
        <View style={styles.footer}>
          <TouchableOpacity style={styles.shareButton} onPress={handleShare}>
            <Text style={styles.shareButtonText}>Share PDF</Text>
          </TouchableOpacity>
        </View>
      ) : null}
    </View>
  );
}

const markdownStyles = {
  body: { color: Colors.text, fontSize: FontSize.md, lineHeight: 24, paddingTop: 4 },
  heading1: { color: Colors.text, fontSize: FontSize.xxl, lineHeight: 32, fontWeight: '700' as const, marginTop: Spacing.xs, marginBottom: Spacing.sm },
  heading2: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '600' as const, marginVertical: Spacing.sm },
  heading3: { color: Colors.text, fontSize: FontSize.lg, fontWeight: '600' as const, marginVertical: Spacing.xs },
  paragraph: { color: Colors.text, marginBottom: Spacing.sm },
  strong: { color: Colors.text, fontWeight: '700' as const },
  em: { fontStyle: 'italic' as const },
  bullet_list_icon: { color: Colors.text },
  ordered_list_icon: { color: Colors.text },
  list_item: { color: Colors.text, marginBottom: Spacing.xs },
  hr: { backgroundColor: Colors.border, marginVertical: Spacing.md },
  blockquote: { backgroundColor: Colors.surfaceAlt, borderLeftColor: Colors.primary, borderLeftWidth: 4, paddingLeft: Spacing.md, marginVertical: Spacing.sm },
  code_inline: { backgroundColor: Colors.surfaceAlt, color: Colors.text, paddingHorizontal: 4 },
  code_block: { backgroundColor: Colors.surfaceAlt, color: Colors.text, padding: Spacing.md, borderRadius: BorderRadius.sm },
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  loading: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: Spacing.lg,
    paddingBottom: 100,
  },
  title: {
    fontSize: FontSize.xxl,
    fontWeight: '700',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  date: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  sectionHeader: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: 12,
  },
  notesContainer: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    borderWidth: 1,
    borderColor: Colors.border,
    marginBottom: Spacing.lg,
    overflow: 'visible',
  },
  markdownWrapper: {
    paddingTop: 10,
    overflow: 'visible',
  },
  notesText: {
    fontSize: FontSize.md,
    color: Colors.text,
    lineHeight: 24,
  },
  transcriptSection: {
    marginTop: Spacing.sm,
  },
  toggleButton: {
    paddingVertical: Spacing.sm,
  },
  toggleText: {
    fontSize: FontSize.md,
    color: Colors.primary,
    fontWeight: '600',
  },
  transcriptBox: {
    backgroundColor: Colors.surfaceAlt,
    borderRadius: BorderRadius.md,
    padding: Spacing.md,
    marginTop: Spacing.sm,
  },
  transcriptText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  footer: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    padding: Spacing.lg,
    paddingBottom: Spacing.xl,
    backgroundColor: Colors.background,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  shareButton: {
    backgroundColor: Colors.primary,
    borderRadius: BorderRadius.md,
    paddingVertical: Spacing.md,
    alignItems: 'center',
  },
  shareButtonText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },
});
