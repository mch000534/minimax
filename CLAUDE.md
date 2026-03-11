# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 一個單頁應用程式 (SPA)，提供 MiniMax AI API 的 Web 介面，支援三大功能：
- **TTS（文字轉語音）**：呼叫 `/v1/t2a_v2`
- **音樂生成**：呼叫 `/v1/music_generation`
- **聲音管理**：列表、預覽、克隆、刪除自訂聲音（`/v1/get_voice`、`/v1/voice_clone`、`/v1/delete_voice`）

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

# 啟動代理伺服器（port 3001）
npm start
# 或
node server.js

# 直接開啟前端（不需伺服器，但有 CORS 限制）
open minimax_studio.html
```

## 前端程式碼結構（minimax_studio.html）

所有 JavaScript 在 `<script>` 區塊內，主要函式：

| 函式 | 功能 |
|------|------|
| `switchTab(tabName)` | 切換 TTS / Music / Voices 分頁 |
| `ttsInsertText()` / 主 async 區塊 | TTS 生成，呼叫 t2a_v2 |
| `musicInsertTag()` / 主 async 區塊 | 音樂生成 |
| `vmFetchVoices()` | 取得聲音列表 |
| `vmPreviewVoice()` | 預覽聲音 |
| `vmDeleteVoice()` | 刪除聲音 |
| 聲音克隆 async 區塊 | 上傳檔案 → 克隆聲音 |

CSS 使用 CSS 變數管理三個分頁的主題色（`--tts-accent`、`--music-accent`、`--voices-accent`）。
