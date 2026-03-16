import OpenAI from 'openai';
import { Platform } from 'react-native';
import {
  getInfoAsync,
  getContentUriAsync,
  uploadAsync,
  FileSystemUploadType,
} from 'expo-file-system/legacy';
import { SUMMARIZE_PROMPT } from '@/constants/prompts';
import type { TranscriptionProgress } from '@/types';

/** Ensure URI is in a form the native FormData can read (file:// or content://). */
async function getUploadUri(fileUri: string): Promise<string> {
  const normalized =
    fileUri.startsWith('file://') || fileUri.startsWith('content://')
      ? fileUri
      : `file://${fileUri.startsWith('/') ? '' : '/'}${fileUri}`;

  const info = await getInfoAsync(normalized);
  if (!info.exists) {
    console.error('[Transcription] File missing', { uri: normalized });
    throw new Error(`Audio file not found: ${normalized}`);
  }
  const size = 'size' in info ? info.size : 0;
  if (size === 0) {
    console.error('[Transcription] File empty', { uri: normalized });
    throw new Error('Audio file is empty (0 bytes). Recording may have failed.');
  }
  console.log('[Transcription] Uploading file', {
    uri: normalized,
    sizeBytes: size,
  });

  // On Android, FormData sometimes works better with content:// so the HTTP stack can read the file.
  if (Platform.OS === 'android') {
    try {
      const contentUri = await getContentUriAsync(normalized);
      return contentUri;
    } catch (e) {
      console.warn('[Transcription] getContentUriAsync failed, using file URI', e);
    }
  }
  return normalized;
}

export async function transcribeChunks(
  apiKey: string,
  chunkPaths: string[],
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<string> {
  const transcripts: string[] = [];

  for (let i = 0; i < chunkPaths.length; i++) {
    onProgress?.({
      currentChunk: i + 1,
      totalChunks: chunkPaths.length,
      phase: 'transcribing',
    });

    const transcript = await transcribeSingleChunk(apiKey, chunkPaths[i]);
    transcripts.push(transcript);
  }

  return transcripts.join(' ');
}

async function transcribeSingleChunk(
  apiKey: string,
  fileUri: string
): Promise<string> {
  const uploadUri = await getUploadUri(fileUri);

  // Use legacy uploadAsync so the native layer reads the file and builds the
  // multipart body. On iOS, fetch + FormData with { uri } often does not
  // actually stream the file bytes to the server, which causes "corrupted or
  // unsupported" from the API even when the local file is valid.
  let result: { status: number; body: string };
  try {
    result = await uploadAsync(
      'https://api.openai.com/v1/audio/transcriptions',
      uploadUri,
      {
        httpMethod: 'POST',
        uploadType: FileSystemUploadType.MULTIPART,
        fieldName: 'file',
        mimeType: 'audio/mp4',
        parameters: {
          model: 'gpt-4o-transcribe',
          response_format: 'text',
          language: 'en',
        },
        headers: { Authorization: `Bearer ${apiKey}` },
      }
    );
  } catch (networkError: any) {
    console.error('[Transcription] Network error', {
      message: networkError?.message,
      stack: networkError?.stack,
    });
    throw new Error(
      `Transcription network error: ${networkError?.message ?? 'unknown'}`
    );
  }

  const rawBody = result.body;

  if (result.status !== 200) {
    try {
      const parsed = JSON.parse(rawBody);
      const apiMessage =
        parsed?.error?.error?.message ??
        parsed?.error?.message ??
        `Transcription failed (HTTP ${result.status})`;
      console.error('[Transcription] API error', {
        status: result.status,
        error: parsed,
        message: apiMessage,
      });
      throw new Error(apiMessage);
    } catch (err) {
      if (err instanceof Error && !(err instanceof SyntaxError)) throw err;
      console.error('[Transcription] Non-JSON error body', {
        status: result.status,
        body: rawBody,
      });
      throw new Error(`Transcription failed (HTTP ${result.status})`);
    }
  }

  return rawBody.trim();
}

export async function summarizeTranscript(
  apiKey: string,
  transcript: string,
  onProgress?: (progress: TranscriptionProgress) => void
): Promise<string> {
  onProgress?.({ currentChunk: 0, totalChunks: 0, phase: 'summarizing' });

  const client = new OpenAI({ apiKey, dangerouslyAllowBrowser: true });
  const prompt = SUMMARIZE_PROMPT.replace('{transcript}', transcript);

  try {
    const completion = await client.chat.completions.create({
      model: 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.3,
      max_tokens: 4096,
    });

    return completion.choices[0].message.content ?? '';
  } catch (err: any) {
    console.error('[Summarization] Error', {
      message: err?.message,
      status: err?.status,
      data: err?.response?.data ?? err?.error,
    });
    throw new Error(
      err?.message ?? 'Summarization failed. Check console for details.'
    );
  }
}
