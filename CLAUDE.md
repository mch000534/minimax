# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 一個單頁應用程式 (SPA)，提供 MiniMax AI API 的 Web 介面，支援五大功能：
- **TTS（文字轉語音）**：呼叫 `/v1/t2a_v2`
- **聲音複製**：上傳音頻或錄音，呼叫 `/v1/voice_clone`
- **聲音設計**：以文字描述生成新聲音，呼叫 `/v1/voice_design`
- **聲音管理**：列表、預覽、刪除自訂聲音（`/v1/get_voice`、`/v1/delete_voice`）
- **生成歷史**：使用 IndexedDB 儲存 TTS/聲音設計記錄

## 架構

```
minimax_studio.html   # 前端 UI（HTML + CSS + JS，全部在單一檔案）
server.js             # Express 代理伺服器，將 /api/minimax/* 轉發到 https://api.minimax.io/v1
package.json          # 依賴：express, cors, http-proxy-middleware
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

所有 JavaScript 在 `<script>` 區塊內（約第 1622 行開始），主要函式：

| 函式 | 功能 |
|------|------|
| `switchTab(tabName)` | 切換分頁 |
| `toggleSection(id)` | 展開/收合設定區塊 |
| `ttsInsertText(text)` | 插入範例文字到 TTS |
| `musicInsertTag(tag)` | 插入音樂生成標籤 |
| `vcSwitchSource(src)` | 切換聲音複製來源（upload/record） |
| `vcToggleRecord()` | 錄音開始/停止（使用 MediaRecorder API） |
| `vcBlobToWav(blob)` | 將錄音 blob 轉換為 WAV 格式 |
| `vmFetchVoices()` | 取得聲音列表 |
| `vmSetFilter(type)` | 設定聲音篩選條件 |
| `vmPreviewVoice(voiceId, idx, lang)` | 預覽聲音 |
| `vmDeleteVoice(voiceId, voiceType, btn)` | 刪除聲音 |
| `historyOpenDB()` | 開啟 IndexedDB 連線 |
| `historySave(type, label, blob, filename)` | 儲存生成記錄 |
| `historyGetAll()` | 取得所有歷史記錄 |
| `historyDeleteItem(id, btn)` | 刪除單筆記錄 |
| `vdApplyVoice()` / `vdCopyVoiceId()` | 套用/複製聲音設計結果 |

CSS 主題色變數（`--*-accent`、`--*-gradient`）：
- `tts`（語音合成，藍色）
- `music`（音樂生成，粉紅色）
- `voices`（聲音管理，綠色）
- `vd`（聲音設計，橙色）
- `vc`（聲音複製，紫色）
- `history`（生成歷史，淺藍色）
