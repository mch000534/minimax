// cantonese.js — Cantonese conversion and dictionary management module

import { callMinimax } from './shared.js';

// ─── Dictionary CRUD ─────────────────────────────────────────────────────────

const DICT_KEY = 'minimax_cantonese_dict';
const MODEL_KEY = 'minimax_cantonese_model';
const PROMPT_KEY = 'minimax_cantonese_prompt';
const THINKING_KEY = 'minimax_cantonese_thinking';
const DICT_MAX = 500;

function dictLoad() {
    try { return JSON.parse(localStorage.getItem(DICT_KEY) || '[]'); }
    catch { return []; }
}

function dictSave(entries) {
    try {
        localStorage.setItem(DICT_KEY, JSON.stringify(entries));
    } catch {
        alert('localStorage 寫入失敗，請清理舊條目');
    }
}

function genId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
}

function escHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

let editingId = null;

window.dictSaveEntry = function () {
    const wordEl = document.getElementById('dict-word');
    const readingEl = document.getElementById('dict-reading');
    const noteEl = document.getElementById('dict-note');
    const word = wordEl.value.trim();
    const reading = readingEl.value.trim();
    const note = noteEl.value.trim();
    if (!word || !reading) { alert('請填寫原文和粵語讀法'); return; }

    const entries = dictLoad();
    if (editingId) {
        const idx = entries.findIndex(e => e.id === editingId);
        if (idx >= 0) entries[idx] = { ...entries[idx], word, reading, note };
        editingId = null;
        document.getElementById('dict-cancel-btn').style.display = 'none';
        document.getElementById('dict-save-btn').textContent = '新增';
    } else {
        if (entries.length >= DICT_MAX) { alert(`詞典已達 ${DICT_MAX} 筆上限`); return; }
        entries.push({ id: genId(), word, reading, note });
    }
    dictSave(entries);
    wordEl.value = '';
    readingEl.value = '';
    noteEl.value = '';
    dictRenderList();
};

window.dictCancelEdit = function () {
    editingId = null;
    document.getElementById('dict-word').value = '';
    document.getElementById('dict-reading').value = '';
    document.getElementById('dict-note').value = '';
    document.getElementById('dict-cancel-btn').style.display = 'none';
    document.getElementById('dict-save-btn').textContent = '新增';
};

window.dictEditEntry = function (id) {
    const entry = dictLoad().find(e => e.id === id);
    if (!entry) return;
    editingId = id;
    document.getElementById('dict-word').value = entry.word;
    document.getElementById('dict-reading').value = entry.reading;
    document.getElementById('dict-note').value = entry.note || '';
    document.getElementById('dict-cancel-btn').style.display = 'inline-block';
    document.getElementById('dict-save-btn').textContent = '更新';
    document.getElementById('dict-word').focus();
};

window.dictDeleteEntry = function (id) {
    if (!confirm('確定刪除此詞典條目？')) return;
    dictSave(dictLoad().filter(e => e.id !== id));
    dictRenderList(document.getElementById('dict-search').value.trim());
};

window.dictOnSearch = function () {
    dictRenderList(document.getElementById('dict-search').value.trim());
};

function dictRenderList(filter = '') {
    const entries = dictLoad();
    const list = document.getElementById('dict-list');
    const countEl = document.getElementById('dict-count');
    if (!list || !countEl) return;

    const filtered = filter
        ? entries.filter(e => e.word.includes(filter) || e.reading.includes(filter) || (e.note && e.note.includes(filter)))
        : entries;

    countEl.textContent = `${filtered.length} / ${entries.length} 筆`;

    if (!filtered.length) {
        list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:20px;">尚無詞典條目</div>';
        return;
    }

    list.innerHTML = filtered.map(e => `
        <div class="dict-entry">
            <div style="flex:1; min-width:0;">
                <span style="color:var(--text-main); font-weight:500;">${escHtml(e.word)}</span>
                <span style="color:var(--text-secondary); margin:0 6px;">→</span>
                <span style="color:var(--tts-accent);">${escHtml(e.reading)}</span>
                ${e.note ? `<span style="color:var(--text-secondary); font-size:11px; margin-left:8px;">(${escHtml(e.note)})</span>` : ''}
            </div>
            <button class="tool-btn" style="padding:2px 8px; font-size:11px;"
                    onclick="dictEditEntry('${e.id}')">編輯</button>
            <button class="tool-btn dict-delete-btn" style="padding:2px 8px; font-size:11px;"
                    onclick="dictDeleteEntry('${e.id}')">刪除</button>
        </div>
    `).join('');
}

// ─── Cantonese Conversion ────────────────────────────────────────────────────

const DEFAULT_PROMPT = `你是一個港澳粵語語言專家。你的任務是將用戶提供的書面中文（或其他語言文字）轉換為港澳地道的繁體中文粵語口語。

轉換規則：
將書面語詞彙替換為對應的粵語口語表達（例如：「不是」→「唔係」，「什麼」→「咩」，「他/她」→「佢」）
年份自動轉換（例如：「2026年」→「二零二六年」，「2026/1/1」→「二零二六年一月1日」，「2026」→「二零二六」），只轉換年份，其他數字保留原始內容
保持原意不變，但使用自然的港澳粵語語法和句式
如果提供了「讀音參考表」，請優先使用表中的讀法
保留專有名詞、人名、地名不轉換
只輸出轉換後的粵語文本，不要加任何解釋、標記或前綴

{dictionary_section}`;

function getSystemPrompt() {
    return localStorage.getItem(PROMPT_KEY) || DEFAULT_PROMPT;
}

window.cantonesePromptSave = function () {
    const editor = document.getElementById('cantonese-prompt-editor');
    const text = editor.value.trim();
    if (!text) { alert('提示詞不能為空'); return; }
    localStorage.setItem(PROMPT_KEY, text);
    alert('提示詞已儲存');
};

window.cantonesePromptReset = function () {
    if (!confirm('確定恢復預設提示詞？目前的自訂內容將遺失。')) return;
    localStorage.removeItem(PROMPT_KEY);
    document.getElementById('cantonese-prompt-editor').value = DEFAULT_PROMPT;
};

let preConvertText = null;
let postConvertText = null;
let showingOriginal = false;

window.cantoneseToggle = function () {
    const textarea = document.getElementById('tts-input');
    const toggleBtn = document.getElementById('tts-cantonese-toggle');
    const charCount = document.getElementById('tts-char-count');
    if (!preConvertText) return;

    if (showingOriginal) {
        showingOriginal = false;
        toggleBtn.textContent = '顯示原文';
        textarea.value = postConvertText || '';
    } else {
        showingOriginal = true;
        toggleBtn.textContent = '顯示轉換後';
        textarea.value = preConvertText;
    }
    if (charCount) charCount.textContent = `${textarea.value.length} / 10000`;
};

function buildDictionarySection(entries, inputText) {
    if (!entries.length) return '';
    const relevant = entries.length <= 50
        ? entries
        : entries.filter(e => inputText.includes(e.word));
    if (!relevant.length) return '';
    const rows = relevant.map(e =>
        `| ${e.word} | ${e.reading} |${e.note ? ' ' + e.note : ''}`
    ).join('\n');
    return `讀音參考表（請優先使用以下讀法）：\n| 原文 | 粵語讀法 | 備註 |\n|------|----------|------|\n${rows}`;
}

async function callChatCompletion(model, messages) {
    const enableThinking = localStorage.getItem(THINKING_KEY) === 'true';
    const result = await callMinimax({
        dmxapiPath: '/chat/completions',
        body: {
            model, messages,
            temperature: enableThinking ? 0.3 : 0.1,
            max_tokens: 2048,
            enable_thinking: enableThinking,
        },
        noFallback: true,
    });
    const data = result.data;
    if (!data || !data.choices || !data.choices[0]) {
        throw new Error('LLM 回應格式異常');
    }
    return data.choices[0].message.content;
}

async function convertToCantonese() {
    const textarea = document.getElementById('tts-input');
    const text = textarea.value.trim();
    if (!text) { alert('請先輸入文字'); return; }

    const dmxKey = localStorage.getItem('minimax_dmxapi_key');
    if (!dmxKey) { alert('請在設定頁填入 DMXAPI Key'); return; }

    const model = localStorage.getItem(MODEL_KEY) || 'qwen3.5-flash';
    const entries = dictLoad();
    const dictSection = buildDictionarySection(entries, text);
    const promptTemplate = getSystemPrompt();
    const systemMsg = promptTemplate.replace('{dictionary_section}', dictSection);

    const btn = document.getElementById('tts-cantonese-btn');
    const toggleBtn = document.getElementById('tts-cantonese-toggle');
    btn.disabled = true;
    const originalBtnText = btn.textContent;
    btn.textContent = '轉換中...';

    try {
        let output = await callChatCompletion(model, [
            { role: 'system', content: systemMsg },
            { role: 'user', content: `請將以下文字轉換為粵語口語：\n\n${text}` },
        ]);
        output = output.trim().replace(/^(轉換結果|粵語版本|以下係)[：:]\s*/i, '');

        preConvertText = text;
        postConvertText = output;
        showingOriginal = false;

        textarea.value = output;
        const charCount = document.getElementById('tts-char-count');
        if (charCount) charCount.textContent = `${output.length} / 10000`;

        if (toggleBtn) {
            toggleBtn.style.display = '';
            toggleBtn.textContent = '顯示原文';
        }
        const dictBtn = document.getElementById('tts-dict-panel-btn');
        if (dictBtn) dictBtn.style.display = '';
    } catch (e) {
        alert('粵語轉換失敗：' + e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = originalBtnText;
    }
}

window.cantoneseConvert = convertToCantonese;

// ─── TTS Inline Dictionary Panel ─────────────────────────────────────────────

let ttsDictEditingId = null;

window.cantoneseToggleDict = function () {
    const panel = document.getElementById('tts-dict-panel');
    if (!panel) return;
    const isOpen = panel.style.display !== 'none';
    panel.style.display = isOpen ? 'none' : '';
    if (!isOpen) ttsDictRenderList();
};

window.ttsDictSaveEntry = function () {
    const wordEl = document.getElementById('tts-dict-word');
    const readingEl = document.getElementById('tts-dict-reading');
    const noteEl = document.getElementById('tts-dict-note');
    const word = wordEl.value.trim();
    const reading = readingEl.value.trim();
    const note = noteEl.value.trim();
    if (!word || !reading) { alert('請填寫原文和粵語讀法'); return; }

    const entries = dictLoad();
    if (ttsDictEditingId) {
        const idx = entries.findIndex(e => e.id === ttsDictEditingId);
        if (idx >= 0) entries[idx] = { ...entries[idx], word, reading, note };
        ttsDictEditingId = null;
        document.getElementById('tts-dict-cancel-btn').style.display = 'none';
        document.getElementById('tts-dict-save-btn').textContent = '新增';
    } else {
        if (entries.length >= DICT_MAX) { alert(`詞典已達 ${DICT_MAX} 筆上限`); return; }
        entries.push({ id: genId(), word, reading, note });
    }
    dictSave(entries);
    wordEl.value = '';
    readingEl.value = '';
    noteEl.value = '';
    ttsDictRenderList();
    dictRenderList();
};

window.ttsDictCancelEdit = function () {
    ttsDictEditingId = null;
    document.getElementById('tts-dict-word').value = '';
    document.getElementById('tts-dict-reading').value = '';
    document.getElementById('tts-dict-note').value = '';
    document.getElementById('tts-dict-cancel-btn').style.display = 'none';
    document.getElementById('tts-dict-save-btn').textContent = '新增';
};

window.ttsDictEditEntry = function (id) {
    const entry = dictLoad().find(e => e.id === id);
    if (!entry) return;
    ttsDictEditingId = id;
    document.getElementById('tts-dict-word').value = entry.word;
    document.getElementById('tts-dict-reading').value = entry.reading;
    document.getElementById('tts-dict-note').value = entry.note || '';
    document.getElementById('tts-dict-cancel-btn').style.display = 'inline-block';
    document.getElementById('tts-dict-save-btn').textContent = '更新';
    document.getElementById('tts-dict-word').focus();
};

window.ttsDictDeleteEntry = function (id) {
    if (!confirm('確定刪除此詞典條目？')) return;
    dictSave(dictLoad().filter(e => e.id !== id));
    ttsDictRenderList(document.getElementById('tts-dict-search').value.trim());
    dictRenderList();
};

window.ttsDictOnSearch = function () {
    ttsDictRenderList(document.getElementById('tts-dict-search').value.trim());
};

function ttsDictRenderList(filter = '') {
    const entries = dictLoad();
    const list = document.getElementById('tts-dict-list');
    const countEl = document.getElementById('tts-dict-count');
    if (!list || !countEl) return;

    const filtered = filter
        ? entries.filter(e => e.word.includes(filter) || e.reading.includes(filter) || (e.note && e.note.includes(filter)))
        : entries;

    countEl.textContent = `${filtered.length} / ${entries.length} 筆`;

    if (!filtered.length) {
        list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:12px;">尚無詞典條目</div>';
        return;
    }

    list.innerHTML = filtered.map(e => `
        <div class="dict-entry">
            <div style="flex:1; min-width:0;">
                <span style="color:var(--text-main); font-weight:500;">${escHtml(e.word)}</span>
                <span style="color:var(--text-secondary); margin:0 6px;">→</span>
                <span style="color:var(--tts-accent);">${escHtml(e.reading)}</span>
                ${e.note ? `<span style="color:var(--text-secondary); font-size:11px; margin-left:8px;">(${escHtml(e.note)})</span>` : ''}
            </div>
            <button class="tool-btn" style="padding:2px 8px; font-size:11px;"
                    onclick="ttsDictEditEntry('${e.id}')">編輯</button>
            <button class="tool-btn dict-delete-btn" style="padding:2px 8px; font-size:11px;"
                    onclick="ttsDictDeleteEntry('${e.id}')">刪除</button>
        </div>
    `).join('');
}

// ─── Init ────────────────────────────────────────────────────────────────────

export function init() {
    const modelSelect = document.getElementById('cantonese-model-select');
    const modelCustom = document.getElementById('cantonese-model-custom');

    if (modelSelect && modelCustom) {
        const savedModel = localStorage.getItem(MODEL_KEY) || 'qwen3.5-flash';
        const predefined = [...modelSelect.options].map(o => o.value);
        if (predefined.includes(savedModel)) {
            modelSelect.value = savedModel;
        } else {
            modelSelect.value = 'custom';
            modelCustom.value = savedModel;
            modelCustom.style.display = 'block';
        }

        modelSelect.addEventListener('change', () => {
            if (modelSelect.value === 'custom') {
                modelCustom.style.display = 'block';
                modelCustom.focus();
            } else {
                modelCustom.style.display = 'none';
                localStorage.setItem(MODEL_KEY, modelSelect.value);
            }
        });

        modelCustom.addEventListener('input', () => {
            if (modelCustom.value.trim()) {
                localStorage.setItem(MODEL_KEY, modelCustom.value.trim());
            }
        });
    }

    const thinkingToggle = document.getElementById('cantonese-thinking-toggle');
    if (thinkingToggle) {
        thinkingToggle.checked = localStorage.getItem(THINKING_KEY) === 'true';
        thinkingToggle.addEventListener('change', () => {
            localStorage.setItem(THINKING_KEY, thinkingToggle.checked);
        });
    }

    const promptEditor = document.getElementById('cantonese-prompt-editor');
    if (promptEditor) {
        promptEditor.value = getSystemPrompt();
    }

    dictRenderList();
}
