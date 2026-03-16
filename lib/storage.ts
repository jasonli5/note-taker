import AsyncStorage from '@react-native-async-storage/async-storage';
import type { AppSettings, Lecture } from '@/types';

const LECTURES_KEY = 'lectures';
const SETTINGS_KEY = 'settings';

export async function getSettings(): Promise<AppSettings> {
  const raw = await AsyncStorage.getItem(SETTINGS_KEY);
  if (!raw) return { openaiApiKey: '' };
  return JSON.parse(raw);
}

export async function saveSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

export async function getLectures(): Promise<Lecture[]> {
  const raw = await AsyncStorage.getItem(LECTURES_KEY);
  if (!raw) return [];
  const lectures: Lecture[] = JSON.parse(raw);
  return lectures.sort(
    (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
  );
}

export async function getLecture(id: string): Promise<Lecture | null> {
  const lectures = await getLectures();
  return lectures.find((l) => l.id === id) ?? null;
}

export async function saveLecture(lecture: Lecture): Promise<void> {
  const lectures = await getLectures();
  const idx = lectures.findIndex((l) => l.id === lecture.id);
  if (idx >= 0) {
    lectures[idx] = lecture;
  } else {
    lectures.push(lecture);
  }
  await AsyncStorage.setItem(LECTURES_KEY, JSON.stringify(lectures));
}

export async function deleteLecture(id: string): Promise<void> {
  const lectures = await getLectures();
  const filtered = lectures.filter((l) => l.id !== id);
  await AsyncStorage.setItem(LECTURES_KEY, JSON.stringify(filtered));
}

export async function clearAllLectures(): Promise<void> {
  await AsyncStorage.setItem(LECTURES_KEY, JSON.stringify([]));
}
