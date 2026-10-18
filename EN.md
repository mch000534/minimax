# MiniMax AI Studio

> A browser-based interface integrating MiniMax AI's text-to-speech, voice cloning, voice design, dialog synthesis, and generation history features.

## ✨ Features

- **Text-to-Speech (TTS)**: Multi-voice, emotion, speech rate, and format (mp3/pcm/flac) output, with advanced timbre adjustment
- **Dialog Synthesis**: Paste JSON-format dialog, auto-detect speakers, match voices, support per-segment or batch generation
- **Voice Cloning**: Upload audio or record directly in the browser to clone into a reusable personal voice
- **Voice Design**: Design new voices from text descriptions, preview instantly, and apply to TTS
- **Voice Management**: Browse system voices, cloned voices, and designed voices in one place, with preview and delete support
- **Generation History**: All TTS, dialog synthesis, and voice design records are auto-saved and persist across page refreshes

## 📋 System Requirements

- Node.js 18+
- npm 9+
- MiniMax API Key ([Apply here](https://www.minimax.io))
- Browser with `MediaRecorder` API support (Chrome / Edge / Firefox all supported)

## 🚀 Quick Start

### Installation

```bash
git clone <repo-url>
cd minimax
npm install
```

### Setting Up API Key

After launching, enter your MiniMax API Key in the **Global API Key** field at the bottom of the sidebar.
The key is stored in the browser's `localStorage` and persists across page refreshes.

### Running

```bash
npm start
```

Once the server starts, open your browser to:

```
http://localhost:3001
```

## 📖 Usage Guide

The sidebar navigation order is: TTS → Dialog → Voice Clone → Voice Design → Voice Management → Generation History.

### Text-to-Speech (TTS)

1. Click **Text-to-Speech (TTS)**
2. Enter the text to synthesize (up to 10,000 characters)
3. Select model, voice, speech rate, and volume in the right-side settings panel
4. Click **Generate Speech** — once complete, you can play or download, and it is auto-saved to generation history

> Advanced: Expand "Advanced Adjustments" to modify timbre, pitch, and intensity; "Voice Modification" supports timbre / pitch / intensity fine-tuning.

### Dialog Synthesis

Supports batch voice generation for multi-speaker dialogs, suitable for podcasts, scripts, and dubbing scenarios.

#### Basic Flow

1. Click **Dialog Synthesis**
2. Enter the dialog in JSON format (click "Load Sample" to reference the format)
3. Click **Parse JSON** — automatically detects speakers and enters table editing mode

#### Table Editing

After parsing, you can freely edit the dialog:

- **Drag to reorder**: Hold the ≡ icon and drag to adjust order
- **Change speaker**: Click the speaker dropdown to switch or add speakers
- **Edit text**: Modify content directly in the text box
- **Add dialog**: "+ Add Dialog" button at the bottom
- **Delete dialog**: ✕ button on the right of each row, deletable within 5 seconds

#### Voice Mapping

In the "Speaker Voice Mapping" section at the top, assign a voice to each speaker. Supports both system default voices and custom Voice IDs.

#### Generation Modes

- **Per-Segment Generation**: Each row can be generated independently by clicking the ▶ icon. After generation, a player and download link appear, supporting WAV / MP3 formats.
- **Batch Download**: Click "Generate Full Dialog" to generate all segments at once, auto-merged into a complete audio file (configurable segment interval).

#### Other Operations

- **Download JSON**: Export the current table content as a JSON file
- **Back to Edit**: Convert the table back to JSON format and return to input mode for further editing
- **Merge & Download**: After per-segment generation, click "Merge & Download" to combine all generated segments into a complete audio file

### Voice Clone

#### Method 1: Upload Audio

1. Click **Voice Clone**, stay on the "Upload Audio" tab
2. Drag or click to upload mp3 / m4a / wav files (10 seconds ~ 5 minutes, ≤ 20 MB)
3. Click **Upload & Get File ID**

#### Method 2: Record Now

1. Switch to the "Record Now" tab
2. Click the microphone button to start recording, click again to stop
3. After previewing, click **Use This Recording** (auto-converts to WAV format)
4. Click **Upload & Get File ID**

#### Creating a Voice

1. Fill in the voice name (must start with a letter, alphanumeric and underscores only, 8–256 characters)
2. Click **Create Cloned Voice** — after success, preview and **Apply to TTS**

### Voice Design

1. Click **Voice Design**
2. Fill in the voice description (e.g., *Warm and gentle female narrator, slow-paced*)
3. Fill in the preview text (up to 500 characters)
4. Optionally fill in a custom Voice ID, otherwise the system auto-generates one
5. Click **Design Voice** — after completion, preview, and you can **Apply to TTS** or **Copy Voice ID**. The preview audio is auto-saved to generation history.

### Voice Management

1. Click **Voice Management**
2. Use the top filter bar to switch: All / Cloned Voices / Generated Voices / System Voices
3. Each voice card supports preview (Cantonese / Mandarin / EN), apply to TTS, or delete

### Generation History

1. Click **Generation History**
2. View all TTS, dialog synthesis, and voice design records (persisted with IndexedDB)
3. Each record can be played, downloaded, or deleted individually
4. Click **Clear All** to remove all records at once

## ⚙️ Configuration

| Item | Description | Default |
|------|-------------|---------|
| `PORT` | Proxy server listening port | `3001` |
| API Key | Entered in the UI sidebar, stored in `localStorage` | — |

To change the port:

```bash
PORT=8080 npm start
```

## 🔌 Proxy Server

`server.js` forwards all `/api/minimax/*` requests to `https://api.minimax.io/v1`:

```
/api/minimax/t2a_v2  →  https://api.minimax.io/v1/t2a_v2
```

> **Note**: The frontend currently calls the MiniMax API directly. To protect the API key via the proxy, change `https://api.minimax.io/v1` to `/api/minimax` in `minimax_studio.html`.

## ❓ FAQ

**Q: The page is blank after starting the server?**
Make sure you have run `npm start` and the browser URL is `http://localhost:3001` (do not open the HTML file directly).

**Q: API call returns 401?**
Verify that the API key in the sidebar is correct and that your MiniMax account has sufficient quota.

**Q: Upload failed after recording?**
Browser recordings are auto-converted to WAV format before uploading. If conversion fails, try the "Upload Audio" method instead.

**Q: What is the difference between Voice Design and Voice Cloning?**
Voice Cloning requires a real recording as the source; Voice Design only needs a text description and the AI generates a new voice from scratch.

**Q: Does generation history persist after page refresh?**
Yes, it uses the browser's IndexedDB for storage. Records persist unless manually cleared or browser data is cleared.

**Q: What JSON format does Dialog Synthesis support?**
Must be an array format, where each item contains `speaker` (speaker name) and `text` (dialog content), for example:
```json
[
  { "speaker": "aoede", "text": "Hello everyone!" },
  { "speaker": "puck", "text": "Welcome to the show!" }
]
```

**Q: What is the difference between per-segment generation and batch download?**
Per-segment generation allows independent generation, preview, and download for each segment, suitable for fine-tuning scenarios; batch download generates all segments at once and auto-merges them, suitable for quickly producing a complete audio file.

## 📄 License

ISC
