# Lecture Notes

A mobile app that records lectures, transcribes them with OpenAI Whisper, generates AI-powered summaries, and exports polished PDF notes.

## Features

- **Record** — Capture lectures with chunked audio recording on iOS and Android
- **Transcribe** — Automatically transcribe audio using OpenAI's Whisper API
- **Summarize** — Generate structured, readable notes from raw transcripts using GPT
- **Export** — Save and share lecture notes as formatted PDFs

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [Expo CLI](https://docs.expo.dev/get-started/installation/)
- An [OpenAI API key](https://platform.openai.com/api-keys)

## Getting Started

```bash
npm install
npx expo start
```

Open the app on your device using Expo Go, or run on a simulator:

```bash
npx expo start --ios
npx expo start --android
```

On first launch, go to **Settings** and enter your OpenAI API key. Your key is stored locally on your device and never leaves it except to call the OpenAI API directly.

## Tech Stack

- [React Native](https://reactnative.dev/) + [Expo](https://expo.dev/) (SDK 55)
- [Expo Router](https://docs.expo.dev/router/introduction/) for file-based navigation
- [OpenAI API](https://platform.openai.com/docs) for transcription and summarization
- [Expo Print](https://docs.expo.dev/versions/latest/sdk/print/) + [Expo Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/) for PDF export

## License

[MIT](LICENSE)
