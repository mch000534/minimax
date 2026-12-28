# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 單頁應用程式（SPA），提供 MiniMax AI API 的 Web 介面。前端採用模組化 JS 架構，由 Express 代理伺服器 `server.js` 提供服務。

## 常用指令

```bash
npm install          # 安裝依賴
npm start            # 啟動代理伺服器（預設 port 3001）
PORT=8080 npm start  # 指定埠號啟動
```

無 build step、無測試框架、無 linter 設定。

## 架構

### 核心檔案

- **`minimax_studio.html`** — 整個 SPA 的 HTML 結構，CSS 引用 `css/styles.css`，JS 透過 `<script type="module" src="js/app.js">` 載入
- **`css/styles.css`** — 所有樣式，使用 CSS 變數定義主題色
- **`server.js`** — Express 伺服器，提供靜態檔案並代理 `/api/minimax/*` → `https://api.minimax.io/v1`
- **SheetJS（CDN）** — 用於詞典 Excel 匯出/匯入（`xlsx-0.20.3`，透過 CDN 載入）

### JS 模組（`js/` 目錄）

| 模組 | 功能 |
|------|------|
| `app.js` | 入口，按順序初始化所有模組 |
| `shared.js` | 共享狀態、Provider 抽象（官方/DMXAPI）、`callMinimax()` 自動備援、TTS payload 工具、API Key 管理 |
| `tts.js` | TTS 分頁邏輯 |
| `cantonese.js` | 粵語轉換（LLM 呼叫）、多音字詞典 CRUD、批次選取刪除、Excel 匯出/匯入、系統提示詞管理 |
| `music.js` | 音樂生成（DMXAPI only） |
| `dialog.js` | 對話合成（多角色 JSON）、粵語轉換（匯入 `cantonese.js` 的 `callChatCompletion` / `getSystemPrompt`） |
| `subtitle.js` | 字幕配音（SRT 上傳/拖曳、按時間碼逐段生成、超長警告、時間軸對齊/序列合併 WAV、ZIP 打包下載；匯入 `dialog.js` 的 `dialogVoiceOptions` / `normalizeAudioBuffer`） |
| `voice-clone.js` | 聲音複製（上傳/錄音） |
| `voice-design.js` | 聲音設計（文字描述） |
| `voice-management.js` | 聲音列表管理 |
| `history.js` | IndexedDB 生成歷史（類型分類篩選、關鍵字搜尋、多選/全選、批量刪除、批量 ZIP 下載） |

**初始化順序**（`app.js`）：shared → history → cantonese → tts → music → voice-clone → voice-design → voice-management → dialog → subtitle

### 儲存

- **localStorage**：API 金鑰（`minimax_api_key`、`minimax_dmxapi_key`、`minimax_custom_api_key`、`minimax_custom_base_url`）、來源優先順序（`minimax_provider_order`）、粵語轉換設定（`minimax_cantonese_model`、`minimax_cantonese_prompt`、`minimax_cantonese_thinking`、`minimax_cantonese_dict`、`minimax_cantonese_models_cache`）
- **IndexedDB**：生成歷史（`minimax_history_db`，store: `history`）

### Provider 抽象

`shared.js` 定義 `PROVIDERS` 物件，支援官方 MiniMax、DMXAPI、自訂 OpenAI 相容 API 三個來源。`callMinimax()` 按 `getProviderOrder()`（設定頁可手動排序，預設 official → dmxapi → custom）依序嘗試已填 Key 的來源，失敗時自動備援。自訂來源使用 Bearer 認證，僅用於 LLM 呼叫（`/chat/completions` 粵語轉換、`/models` 取得模型），不參與語音或音樂生成。自訂請求透過 `fetchCustomApi()` 路由：http(s) 頁面走同源 `/api/custom-proxy`；file:// 獨立版先直連，失敗則退回 `http://localhost:8080` 的代理（需 npm start）。

| 功能 | 官方路徑 | DMXAPI 路徑 | 備註 |
|------|----------|-------------|------|
| TTS | `/t2a_v2` | `/audio/speech`（2.6）或 `/responses`（2.8） | 自動備援 |
| 音樂 | — | `/responses` | DMXAPI only |
| 粵語轉換 | — | `/chat/completions` | DMXAPI 或自訂 OpenAI 相容 API |
| 聲音複製 | `/files/upload` + `/voice_clone` | `/files/upload`（備援） | 建立聲音僅官方 |
| 聲音設計 | `/voice_design` | — | 官方 only |
| 聲音管理 | `/get_voice`、`/delete_voice` | — | 官方 only |

## 關鍵開發模式

- **Inline onclick 處理器**：在 `onclick` 屬性中使用的函式必須掛載到 `window`（如 `window.cantoneseConvert`、`window.dictSaveEntry`）。僅內部使用的函式不需要。
- **事件監聽器**：使用 `e.currentTarget` 而非 `e.target`，避免點擊子元素（SVG、圖示）時出錯。
- **音頻處理管線**：MiniMax API 回傳 hex 編碼的 MP3。轉換流程：`hexToUint8Array()` → `AudioContext.decodeAudioData()` → `audioBufferToWav()` 輸出 WAV。
- **分頁主題色**：`switchTab(tabName)` 根據當前分頁更新 CSS 變數 `--active-accent` / `--active-gradient`。分頁名稱：`tts`、`music`、`voice-clone`、`voice-design`、`history`、`dialog`、`subtitle`、`voices`、`settings`。
- **粵語轉換流程**：TTS 輸入文字 → 載入詞典 → 組合 system prompt（含詞典參考表） → `callMinimax({ dmxapiPath: '/chat/completions' })` → 結果回填 → 可切換原文/轉換後 → 可展開內嵌詞典面板即時調整
- **詞典管理**：設定頁和 TTS 內嵌面板共用同一份 localStorage 資料。支援多選刪除（checkbox + 全選 + 批次刪除列）、Excel 匯出（SheetJS `XLSX.writeFile`）、Excel 匯入（覆蓋/追加選擇，欄位支援中英文）
- **對話合成流程**：JSON 輸入 → 可選「粵語轉換」（`window.dialogCantoneseConvert`，逐段呼叫 LLM）→ `dialogParseJson()` 提取角色 → 表格編輯模式 → 可選「粵語轉換」（`window.dialogTableCantoneseConvert`）→ 逐段或批次生成 → 可選合併下載（`window.dialogMergeAndDownload()`）

## API 端點

| 功能 | 端點 | 方法 |
|------|------|------|
| 語音合成 | `/v1/t2a_v2` | POST |
| 音樂生成 | `/v1/music_generation` | POST |
| 檔案上傳（聲音複製用） | `/v1/files/upload` | POST |
| 聲音複製 | `/v1/voice_clone` | POST |
| 聲音設計 | `/v1/voice_design` | POST |
| 取得聲音列表 | `/v1/get_voice` | POST |
| 刪除聲音 | `/v1/delete_voice` | POST |
| Chat Completions（粵語轉換） | `/v1/chat/completions`（DMXAPI） | POST |
| 自訂 API 代理 | `/api/custom-proxy`（server.js） | ALL | 轉發 `X-Target-URL` 指定的目標，解決本地 LLM 端點的瀏覽器 CORS 限制 |

官方端點使用 `Authorization: Bearer ${apiKey}`，DMXAPI 使用 `Authorization: ${apiKey}`（無 Bearer 前綴）。

## 對話合成 JSON 格式

```json
[
  { "speaker": "aoede", "text": "大家好！" },
  { "speaker": "puck", "text": "歡迎收聽！" }
]
```

每個項目需包含 `speaker`（角色名）和 `text`（對話內容）。
