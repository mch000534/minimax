# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 一個單頁應用程式 (SPA)，提供 MiniMax AI API 的 Web 介面，支援六大功能：
- **TTS（文字轉語音）**：呼叫 `/v1/t2a_v2`
- **對話合成**：多角色 JSON 對話批量生成，支援逐段/整合模式
- **聲音複製**：上傳音頻或錄音，呼叫 `/v1/voice_clone`
- **聲音設計**：以文字描述生成新聲音，呼叫 `/v1/voice_design`
- **聲音管理**：列表、預覽、刪除自訂聲音（`/v1/get_voice`、`/v1/delete_voice`）
- **生成歷史**：使用 IndexedDB 储存 TTS/對話合成/聲音設計記錄

## 架構

```
minimax_studio.html   # 前端 UI（HTML + CSS + JS，全部在單一檔案）
server.js             # Express 代理伺服器，將 /api/minimax/* 轉發到 https://api.minimax.io/v1
package.json          # 依賴：express, cors, http-proxy-middleware
README.md             # 使用說明文件
```

**重要**：前端目前直接呼叫 `https://api.minimax.io/v1/*`（繞過代理），API 金鑰儲存在瀏覽器的 `localStorage`（key: `minimax_api_key`）。代理伺服器 (`server.js`) 存在但前端尚未使用它。

## 常用指令

```bash
# 安裝依賴
npm install

# 啟動代理伺服器（預設 port 3001）
npm start
# 或指定埠號
PORT=8080 npm start
```

## 前端程式碼結構（minimax_studio.html）

所有 JavaScript 在 `<script>`區塊內（約第 1802 行開始），主要函式：

### 共用函式

| 函式 | 功能 |
|------|------|
| `switchTab(tabName)` | 切換分頁，更新主題色 |
| `toggleSection(id)` | 展開/收合設定區塊 |
| `hexToUint8Array(hexString)` | 將 MiniMax API 返回的 hex 音頻轉為 Uint8Array |

### TTS 函式

| 函式 | 功能 |
|------|------|
| `ttsInsertText(text)` | 插入範例文字到 TTS |

### 對話合成函式（掛載於 window 供 inline onclick 使用）

| 函式 | 功能 |
|------|------|
| `window.dialogFormatJson()` | 格式化 JSON輸入 |
| `window.dialogLoadSample()` | 載入範例對話 JSON |
| `window.dialogParseJson()` | 解析 JSON，提取角色，切換到表格模式 |
| `window.dialogExportJson()` | 下載表格內容為 JSON檔案 |
| `window.dialogBackToJson()` | 返回 JSON輸入模式 |
| `window.dialogAddRow()` | 新增對話行 |
| `window.dialogUndoDelete()` | 復原刪除的對話 |
| `window.dialogMergeAndDownload()` | 合併已生成音檔並下載 |
| `dialogRenderTable()` | 渲染表格（內部函式） |
| `dialogRenderVoiceMapping()` | 渲染角色音色配對（內部函式） |
| `dialogGenerateRow(idx)` | 獨立生成單行對話（內部函式） |
| `audioBufferToWav(buffer)` | AudioBuffer 轉 WAV Blob |

### 聲音複製函式

| 函式 | 功能 |
|------|------|
| `vcSwitchSource(src)` | 切換聲音複製來源（upload/record） |
| `vcToggleRecord()` | 錄音開始/停止（使用 MediaRecorder API） |
| `vcBlobToWav(blob)` | 將錄音 blob 轉換為 WAV 格式 |

### 聲音管理函式

| 函式 | 功能 |
|------|------|
| `vmFetchVoices()` | 取得聲音列表 |
| `vmSetFilter(type)` | 設定聲音篩選條件 |
| `vmPreviewVoice(voiceId, idx, lang)` | 預覽聲音 |
| `vmDeleteVoice(voiceId, voiceType, btn)` | 刪除聲音 |

### 生成歷史函式（IndexedDB）

| 函式 | 功能 |
|------|------|
| `historyOpenDB()` | 開啟 IndexedDB 連線 |
| `historySave(type, label, blob, filename)` | 储存生成記錄 |
| `historyGetAll()` | 取得所有歷史記錄 |
| `historyDeleteItem(id, btn)` | 刪除單筆記錄 |

### 聲音設計函式

| 函式 | 功能 |
|------|------|
| `vdApplyVoice()` | 套用聲音設計結果到 TTS |
| `vdCopyVoiceId()` | 複製 Voice ID |

## CSS 主題色變數

| 功能 | 變數名 |顏色 |
|------|--------|------|
| 語音合成 | `--tts-accent`, `--tts-gradient` | 藍色 |
| 對話合成 | `--dialog-accent`, `--dialog-gradient` | 橙色 |
| 音樂生成 | `--music-accent`, `--music-gradient` | 粉紅色 |
| 聲音複製 | `--vc-accent`, `--vc-gradient` | 紫色 |
| 聲音設計 | `--vd-accent`, `--vd-gradient` | 橙色 |
| 聲音管理 | `--voices-accent`, `--voices-gradient` | 綠色 |
| 生成歷史 | `--history-accent`, `--history-gradient` | 淺藍色 |

## 對話合成 JSON 格式

```json
[
  { "speaker": "aoede", "text": "大家好！" },
  { "speaker": "puck", "text": "歡迎收聽！" }
]
```

每個項目需包含 `speaker`（角色名）和 `text`（對話內容）。

## 開發注意事項

- 所有 inline `onclick` 使用的函式必須掛載到 `window`（如 `window.dialogParseJson = function() {...}`）
- 事件監聽器內使用 `e.currentTarget`而非 `e.target` 以避免點擊子元素（如 SVG）時出錯
- 音頻格式轉換：MiniMax API 返回 MP3 hex，可用 `AudioContext.decodeAudioData()` 轉為 WAV