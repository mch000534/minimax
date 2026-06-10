# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## 專案概述

MiniMax AI Studio — 單頁應用程式 (SPA)，提供 MiniMax AI API 的 Web 介面，支援七大功能：
- **TTS（文字轉語音）**：呼叫 `/v1/t2a_v2`（官方）或 `/audio/speech`、`/responses`（DMXAPI）
- **粵語轉換**：透過 DMXAPI 呼叫 LLM（預設 qwen3.5-flash），將書面中文轉為港澳粵語口語，支援多音字詞典
- **對話合成**：多角色 JSON 對話批量生成，支援逐段/整合模式
- **音樂生成**：透過 DMXAPI 生成 AI 音樂（Music-2.5）
- **聲音複製**：上傳音頻或錄音，呼叫 `/v1/voice_clone`
- **聲音設計**：以文字描述生成新聲音，呼叫 `/v1/voice_design`
- **聲音管理**：列表、預覽、刪除自訂聲音（`/v1/get_voice`、`/v1/delete_voice`）
- **生成歷史**：使用 IndexedDB 儲存記錄

## 架構

```
minimax_studio.html        # 前端 UI 結構（HTML）
css/styles.css             # 所有樣式（CSS 變數主題色）
server.js                  # Express 代理伺服器
package.json               # 依賴：express, cors, http-proxy-middleware
js/
  app.js                   # 入口，初始化所有模組
  shared.js                # 共享狀態、Provider 抽象、callMinimax()、TTS 工具
  cantonese.js             # 粵語轉換、詞典 CRUD、提示詞管理
  tts.js                   # TTS 分頁邏輯
  music.js                 # 音樂生成
  dialog.js                # 對話合成、粵語轉換（匯入 cantonese.js）
  voice-clone.js           # 聲音複製
  voice-design.js          # 聲音設計
  voice-management.js      # 聲音列表管理
  history.js               # IndexedDB 生成歷史
README.md                  # 使用說明文件
AGENTS.md                  # Qoder 開發指引
```

**重要**：前端目前直接呼叫 API（繞過代理）。官方 API 金鑰和 DMXAPI Key 分別儲存在 `localStorage`。`callMinimax()` 提供自動備援（官方失敗 → DMXAPI）。

## 常用指令

```bash
npm install
npm start          # 預設 port 3001
PORT=8080 npm start
```

## 前端程式碼結構

### 共用函式（shared.js）

| 函式 | 功能 |
|------|------|
| `switchTab(tabName)` | 切換分頁，更新主題色 |
| `toggleSection(id)` | 展開/收合設定區塊 |
| `callMinimax({...})` | 統一 API 呼叫，支援官方/DMXAPI 自動備援 |
| `hexToUint8Array(hexString)` | hex 音頻轉 Uint8Array |
| `audioBufferToWav(buffer)` | AudioBuffer 轉 WAV Blob |
| `ttsBuildOfficialPayload()` | 建構官方 TTS payload |
| `ttsTransformForProvider()` | 按 provider 轉換 TTS payload 格式 |
| `ttsResolveAudio()` | 解碼 TTS 回應（hex 或 binary） |

### 粵語轉換函式（cantonese.js）

| 函式 | 功能 |
|------|------|
| `window.cantoneseConvert()` | 執行粵語轉換（LLM 呼叫） |
| `window.cantoneseToggle()` | 切換顯示原文/轉換後文本 |
| `window.cantoneseToggleDict()` | 展開/收合 TTS 內嵌詞典面板 |
| `window.cantonesePromptSave()` | 儲存自訂系統提示詞 |
| `window.cantonesePromptReset()` | 恢復預設提示詞 |
| `window.dictSaveEntry()` | 新增/更新詞典條目（設定頁） |
| `window.dictEditEntry(id)` | 編輯詞典條目 |
| `window.dictDeleteEntry(id)` | 刪除詞典條目 |
| `window.ttsDictSaveEntry()` | 新增/更新詞典條目（TTS 內嵌面板） |
| `window.ttsDictEditEntry(id)` | 編輯詞典條目（TTS 內嵌面板） |
| `window.ttsDictDeleteEntry(id)` | 刪除詞典條目（TTS 內嵌面板） |
| `window.dictToggleSelect(id, checked)` | 切換單筆條目選取狀態 |
| `window.dictSelectAll(checked)` | 全選/取消全選目前顯示的條目 |
| `window.dictDeleteSelected()` | 刪除所有已選條目 |
| `window.dictExportExcel()` | 匯出詞典為 xlsx 檔案 |
| `window.dictImportExcel(input)` | 匯入 xlsx/csv 檔案（詢問覆蓋/追加） |

### 對話合成函式（dialog.js）

| 函式 | 功能 |
|------|------|
| `window.dialogParseJson()` | 解析 JSON，提取角色 |
| `window.dialogCantoneseConvert()` | 粵語轉換（JSON 輸入模式，逐段轉換 textarea 中的對話文字） |
| `window.dialogTableCantoneseConvert()` | 粵語轉換（表格編輯模式，逐段轉換 dialogParsedData 並重新渲染表格） |
| `window.dialogMergeAndDownload()` | 合併已生成音檔並下載 |
| `window.dialogExportJson()` | 下載表格內容為 JSON |
| `window.dialogBackToJson()` | 返回 JSON 輸入模式 |

### 聲音管理函式（voice-management.js）

| 函式 | 功能 |
|------|------|
| `vmFetchVoices()` | 取得聲音列表 |
| `vmPreviewVoice(voiceId, idx, lang)` | 預覽聲音 |
| `vmDeleteVoice(voiceId, voiceType, btn)` | 刪除聲音 |

### 生成歷史函式（history.js，IndexedDB）

| 函式 | 功能 |
|------|------|
| `historySave(type, label, blob, filename)` | 儲存生成記錄 |
| `historyGetAll()` | 取得所有歷史記錄 |
| `historyDeleteItem(id, btn)` | 刪除單筆記錄 |

## localStorage 鍵值

| Key | 用途 |
|-----|------|
| `minimax_api_key` | 官方 API Key |
| `minimax_dmxapi_key` | DMXAPI Key |
| `minimax_cantonese_model` | 粵語轉換 LLM 模型（預設 `qwen3.5-flash`） |
| `minimax_cantonese_prompt` | 粵語轉換系統提示詞（可自訂） |
| `minimax_cantonese_thinking` | 思考模式開關（`true`/`false`，預設關閉） |
| `minimax_cantonese_dict` | 多音字詞典（JSON 陣列，上限 500 筆） |

## CSS 主題色變數

| 功能 | 變數名 | 顏色 |
|------|--------|------|
| 語音合成 | `--tts-accent`, `--tts-gradient` | 藍色 |
| 對話合成 | `--dialog-accent`, `--dialog-gradient` | 橙色 |
| 音樂生成 | `--music-accent`, `--music-gradient` | 粉紅色 |
| 聲音複製 | `--vc-accent`, `--vc-gradient` | 紫色 |
| 聲音設計 | `--vd-accent`, `--vd-gradient` | 橙色 |
| 聲音管理 | `--voices-accent`, `--voices-gradient` | 綠色 |
| 生成歷史 | `--history-accent`, `--history-gradient` | 淺藍色 |
| 設定 | `--settings-accent`, `--settings-gradient` | 灰色 |

## 開發注意事項

- 所有 inline `onclick` 使用的函式必須掛載到 `window`（如 `window.cantoneseConvert = function() {...}`）
- 事件監聽器內使用 `e.currentTarget` 而非 `e.target` 以避免點擊子元素出錯
- 音頻格式轉換：MiniMax API 返回 MP3 hex，可用 `AudioContext.decodeAudioData()` 轉為 WAV
- ES Module：所有 JS 檔案使用 `import`/`export`，透過 `<script type="module">` 載入
- SheetJS（CDN）：Excel 匯出/匯入功能依賴 SheetJS，透過 `<script src="https://cdn.sheetjs.com/xlsx-0.20.3/package/dist/xlsx.full.min.js">` 載入。`window.XLSX` 為全域物件
- 詞典面板有兩套 CRUD（設定頁 `dict*` 和 TTS 內嵌 `ttsDict*`），共用同一份 localStorage 資料和同一個 `selectedIds` Set。操作後需同時呼叫 `dictRenderList()` 和 `ttsDictRenderList()` 保持同步
- `cantonese.js` 匯出 `callChatCompletion` 和 `getSystemPrompt`，供 `dialog.js` 匯入實作對話粵語轉換。`cantonese.js` 必須在 `dialog.js` 之前初始化（`app.js` 已確保順序）
