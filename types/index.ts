export type LectureStatus =
  | 'recording'
  | 'recorded'
  | 'transcribing'
  | 'summarizing'
  | 'completed'
  | 'error';

export interface Lecture {
  id: string;
  title: string;
  date: string;
  duration: number;
  status: LectureStatus;
  chunkCount: number;
  transcript?: string;
  notes?: string;
  pdfUri?: string;
  errorMessage?: string;
}

export interface AppSettings {
  openaiApiKey: string;
}

export interface TranscriptionProgress {
  currentChunk: number;
  totalChunks: number;
  phase: 'transcribing' | 'summarizing' | 'generating_pdf' | 'done';
}
