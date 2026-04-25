# AGENTS.md

This file provides guidance to Qoder (qoder.com) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 單頁應用程式（SPA），提供 MiniMax AI API 的 Web 介面。前端（HTML + CSS + JS）全部集中在一個檔案 `minimax_studio.html`，由 Express 代理伺服器 `server.js` 提供服務。

## 常用指令

```bash
npm install          # 安裝依賴
npm start            # 啟動代理伺服器（預設 port 3001）
PORT=8080 npm start  # 指定埠號啟動
```

無 build step、無測試框架、無 linter 設定。

## 架構

只有兩個核心檔案：

- **`minimax_studio.html`**（~3848 行）— 整個 SPA：HTML 結構、CSS 主題、所有 JavaScript 邏輯。`<script>` 區塊從第 1827 行開始。
- **`server.js`** — Express 伺服器，提供靜態檔案並代理 `/api/minimax/*` → `https://api.minimax.io/v1`。

**重要**：Proxy 已建置但前端目前直接呼叫 `https://api.minimax.io/v1/*`（共 10 處 fetch），繞過代理。若需改用代理保護金鑰，將 HTML 中所有 `https://api.minimax.io/v1` 替換為 `/api/minimax`。

API 金鑰儲存在瀏覽器 `localStorage`（key: `minimax_api_key`）。生成歷史使用 IndexedDB（資料庫名 `minimax_history_db`，store 名 `history`）。

## 關鍵開發模式

- **Inline onclick 處理器**：在 `onclick` 屬性中使用的函式必須掛載到 `window`（如 `window.dialogParseJson = function() {...}`）。僅內部使用的函式不需要。
- **事件監聽器**：使用 `e.currentTarget` 而非 `e.target`，避免點擊子元素（SVG、圖示）時出錯。
- **音頻處理管線**：MiniMax API 回傳 hex 編碼的 MP3。轉換流程：`hexToUint8Array()` → `AudioContext.decodeAudioData()` → `audioBufferToWav()` 輸出 WAV。
- **分頁主題色**：`switchTab(tabName)` 根據當前分頁更新 CSS 變數 `--active-accent` / `--active-gradient`。分頁名稱對應：`tts`、`music`、`voice-clone`、`voice-design`、`history`、`dialog`、`voices`。各功能在 `:root` 定義獨立的 accent/gradient 變數。
- **對話合成流程**：JSON 輸入 → `dialogParseJson()` 提取角色 → 表格編輯模式 → 逐段或批次生成 → 可選合併下載（`window.dialogMergeAndDownload()`）。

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

所有端點使用 `Authorization: Bearer ${apiKey}` header。

## 對話合成 JSON 格式

```json
[
  { "speaker": "aoede", "text": "大家好！" },
  { "speaker": "puck", "text": "歡迎收聽！" }
]
```

每個項目需包含 `speaker`（角色名）和 `text`（對話內容）。
