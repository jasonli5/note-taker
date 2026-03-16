import { useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  StyleSheet,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import { useRouter, useFocusEffect } from 'expo-router';
import { getLectures, deleteLecture, getSettings, clearAllLectures } from '@/lib/storage';
import { deleteLecturePdf } from '@/lib/pdf';
import { Colors, Spacing, FontSize, BorderRadius } from '@/constants/theme';
import type { Lecture, LectureStatus } from '@/types';

const STATUS_CONFIG: Record<LectureStatus, { label: string; color: string; bg: string }> = {
  recording: { label: 'Recording', color: Colors.recording, bg: Colors.recordingLight },
  recorded: { label: 'Recorded', color: Colors.warning, bg: Colors.warningLight },
  transcribing: { label: 'Transcribing…', color: Colors.primary, bg: '#EEF2FF' },
  summarizing: { label: 'Summarizing…', color: Colors.primary, bg: '#EEF2FF' },
  completed: { label: 'Completed', color: Colors.success, bg: Colors.successLight },
  error: { label: 'Error', color: Colors.error, bg: Colors.errorLight },
};

function formatDuration(ms: number): string {
  const totalSec = Math.floor(ms / 1000);
  const h = Math.floor(totalSec / 3600);
  const m = Math.floor((totalSec % 3600) / 60);
  const s = totalSec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function HomeScreen() {
  const router = useRouter();
  const [lectures, setLectures] = useState<Lecture[]>([]);

  useFocusEffect(
    useCallback(() => {
      getLectures().then(setLectures);
    }, [])
  );

  async function handleNewRecording() {
    const settings = await getSettings();
    if (!settings.openaiApiKey) {
      Alert.alert(
        'API Key Required',
        'Please set your OpenAI API key in Settings before recording.',
        [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Go to Settings', onPress: () => router.push('/settings') },
        ]
      );
      return;
    }
    router.push('/record');
  }

  function handleDelete(lecture: Lecture) {
    Alert.alert('Delete Lecture', `Delete "${lecture.title}"?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          await deleteLecture(lecture.id);
          if (Platform.OS !== 'web') {
            const { cleanupLectureAudio } = require('@/lib/audio');
            cleanupLectureAudio(lecture.id);
          }
          deleteLecturePdf(lecture.id);
          setLectures((prev) => prev.filter((l) => l.id !== lecture.id));
        },
      },
    ]);
  }

  function handleClearAll() {
    if (lectures.length === 0) return;
    Alert.alert(
      'Clear All Lectures',
      `Delete all ${lectures.length} lecture${lectures.length === 1 ? '' : 's'}? This cannot be undone.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Clear All',
          style: 'destructive',
          onPress: async () => {
            if (Platform.OS !== 'web') {
              const { cleanupLectureAudio } = require('@/lib/audio');
              for (const l of lectures) cleanupLectureAudio(l.id);
            }
            for (const l of lectures) deleteLecturePdf(l.id);
            await clearAllLectures();
            setLectures([]);
          },
        },
      ]
    );
  }

  function renderLecture({ item }: { item: Lecture }) {
    const status = STATUS_CONFIG[item.status];
    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => {
          if (item.status === 'completed') {
            router.push(`/lecture/${item.id}`);
          }
        }}
        onLongPress={() => handleDelete(item)}
        activeOpacity={0.7}
      >
        <View style={styles.cardHeader}>
          <Text style={styles.cardTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={[styles.badge, { backgroundColor: status.bg }]}>
            <Text style={[styles.badgeText, { color: status.color }]}>
              {status.label}
            </Text>
          </View>
        </View>
        <View style={styles.cardMeta}>
          <Text style={styles.metaText}>{formatDate(item.date)}</Text>
          {item.duration > 0 && (
            <Text style={styles.metaText}> · {formatDuration(item.duration)}</Text>
          )}
        </View>
      </TouchableOpacity>
    );
  }

  return (
    <View style={styles.container}>
      <FlatList
        data={lectures}
        keyExtractor={(item) => item.id}
        renderItem={renderLecture}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Text style={styles.emptyIcon}>🎓</Text>
            <Text style={styles.emptyTitle}>No lectures yet</Text>
            <Text style={styles.emptySubtitle}>
              Tap the button below to record your first lecture
            </Text>
          </View>
        }
      />

      {lectures.length > 0 ? (
        <TouchableOpacity
          style={styles.clearAllButton}
          onPress={handleClearAll}
        >
          <Text style={styles.clearAllText}>Clear all</Text>
        </TouchableOpacity>
      ) : null}

      <TouchableOpacity
        style={styles.settingsButton}
        onPress={() => router.push('/settings')}
      >
        <Text style={styles.settingsIcon}>⚙</Text>
      </TouchableOpacity>

      <TouchableOpacity style={styles.fab} onPress={handleNewRecording}>
        <Text style={styles.fabIcon}>●</Text>
        <Text style={styles.fabText}>Record</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  list: {
    padding: Spacing.md,
    paddingTop: 60,
    paddingBottom: 120,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: BorderRadius.lg,
    padding: Spacing.lg,
    marginBottom: Spacing.md,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  cardTitle: {
    fontSize: FontSize.lg,
    fontWeight: '600',
    color: Colors.text,
    flex: 1,
    marginRight: Spacing.sm,
  },
  badge: {
    paddingHorizontal: Spacing.sm,
    paddingVertical: 2,
    borderRadius: BorderRadius.full,
  },
  badgeText: {
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  cardMeta: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  metaText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 120,
  },
  emptyIcon: {
    fontSize: 48,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: FontSize.xl,
    fontWeight: '600',
    color: Colors.text,
    marginBottom: Spacing.xs,
  },
  emptySubtitle: {
    fontSize: FontSize.md,
    color: Colors.textSecondary,
    textAlign: 'center',
    paddingHorizontal: Spacing.xl,
  },
  clearAllButton: {
    position: 'absolute',
    top: Spacing.md,
    left: Spacing.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    borderRadius: BorderRadius.md,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    justifyContent: 'center',
  },
  clearAllText: {
    fontSize: FontSize.sm,
    color: Colors.textSecondary,
    fontWeight: '500',
  },
  settingsButton: {
    position: 'absolute',
    top: Spacing.md,
    right: Spacing.md,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  settingsIcon: {
    fontSize: 20,
  },
  fab: {
    position: 'absolute',
    bottom: Spacing.xl,
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.recording,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: BorderRadius.full,
    elevation: 4,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
  },
  fabIcon: {
    color: '#FFFFFF',
    fontSize: 12,
    marginRight: Spacing.sm,
  },
  fabText: {
    color: '#FFFFFF',
    fontSize: FontSize.md,
    fontWeight: '600',
  },
});
