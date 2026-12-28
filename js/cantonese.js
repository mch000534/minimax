// cantonese.js — Cantonese conversion and dictionary management module

import { callMinimax, fetchCustomApi } from './shared.js';

// ─── Dictionary CRUD ─────────────────────────────────────────────────────────

const DICT_KEY = 'minimax_cantonese_dict';
const MODEL_KEY = 'minimax_cantonese_model';
const PROMPT_KEY = 'minimax_cantonese_prompt';
const THINKING_KEY = 'minimax_cantonese_thinking';
const MODELS_CACHE_KEY = 'minimax_cantonese_models_cache';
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
const selectedIds = new Set();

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

    const validIds = new Set(filtered.map(e => e.id));
    for (const id of selectedIds) {
        if (!validIds.has(id)) selectedIds.delete(id);
    }
    updateBatchBar(filtered.length);

    if (!filtered.length) {
        list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:20px;">尚無詞典條目</div>';
        return;
    }

    list.innerHTML = filtered.map(e => `
        <div class="dict-entry">
            <input type="checkbox" class="dict-checkbox" data-id="${e.id}" ${selectedIds.has(e.id) ? 'checked' : ''}
                   onchange="dictToggleSelect('${e.id}', this.checked)">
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
    const customReady = localStorage.getItem('minimax_custom_api_key') && localStorage.getItem('minimax_custom_base_url');
    if (!dmxKey && !customReady) { alert('請在設定頁填入 DMXAPI Key 或自訂 OpenAI 相容 API（Base URL + Key）'); return; }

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

    const validIds = new Set(filtered.map(e => e.id));
    for (const id of selectedIds) {
        if (!validIds.has(id)) selectedIds.delete(id);
    }
    updateBatchBar(filtered.length);

    if (!filtered.length) {
        list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:12px;">尚無詞典條目</div>';
        return;
    }

    list.innerHTML = filtered.map(e => `
        <div class="dict-entry">
            <input type="checkbox" class="dict-checkbox" data-id="${e.id}" ${selectedIds.has(e.id) ? 'checked' : ''}
                   onchange="dictToggleSelect('${e.id}', this.checked)">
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

// ─── Batch Select / Delete ───────────────────────────────────────────────────

function updateBatchBar(filteredCount) {
    const count = selectedIds.size;
    const show = count > 0;

    for (const prefix of ['dict', 'tts-dict']) {
        const bar = document.getElementById(`${prefix}-batch-bar`);
        if (bar) bar.style.display = show ? 'flex' : 'none';
        const countSpan = document.getElementById(`${prefix}-selected-count`);
        if (countSpan) countSpan.textContent = `已選 ${count} 筆`;
        const selectAll = document.getElementById(`${prefix}-select-all`);
        if (selectAll) selectAll.checked = filteredCount > 0 && count === filteredCount;
    }
}

window.dictToggleSelect = function (id, checked) {
    if (checked) selectedIds.add(id);
    else selectedIds.delete(id);

    const entries = dictLoad();
    const filtered = document.getElementById('dict-search')?.value.trim()
        ? entries.filter(e => e.word.includes(document.getElementById('dict-search').value.trim()) || e.reading.includes(document.getElementById('dict-search').value.trim()))
        : entries;
    updateBatchBar(filtered.length);

    document.querySelectorAll(`input[data-id="${id}"]`).forEach(cb => { cb.checked = checked; });
};

window.dictSelectAll = function (checked) {
    const entries = dictLoad();
    const searchVal = document.getElementById('dict-search')?.value.trim() || document.getElementById('tts-dict-search')?.value.trim() || '';
    const filtered = searchVal
        ? entries.filter(e => e.word.includes(searchVal) || e.reading.includes(searchVal))
        : entries;

    selectedIds.clear();
    if (checked) filtered.forEach(e => selectedIds.add(e.id));

    document.querySelectorAll('.dict-checkbox').forEach(cb => { cb.checked = checked; });
    updateBatchBar(filtered.length);
};

window.dictDeleteSelected = function () {
    if (!selectedIds.size) return;
    if (!confirm(`確定刪除已選的 ${selectedIds.size} 筆條目？`)) return;
    dictSave(dictLoad().filter(e => !selectedIds.has(e.id)));
    selectedIds.clear();
    dictRenderList(document.getElementById('dict-search')?.value.trim() || '');
    ttsDictRenderList(document.getElementById('tts-dict-search')?.value.trim() || '');
};

// ─── Excel Import / Export ───────────────────────────────────────────────────

window.dictExportExcel = function () {
    const entries = dictLoad();
    if (!entries.length) { alert('詞典目前為空'); return; }
    if (typeof XLSX === 'undefined') { alert('SheetJS 尚未載入，請檢查網路連線後重新整理'); return; }

    const data = entries.map(e => ({
        '原文': e.word,
        '粵語讀法': e.reading,
        '備註': e.note || '',
    }));
    const ws = XLSX.utils.json_to_sheet(data);
    ws['!cols'] = [{ wch: 15 }, { wch: 15 }, { wch: 20 }];
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, '多音字詞典');
    XLSX.writeFile(wb, 'cantonese_dictionary.xlsx');
};

window.dictImportExcel = function (input) {
    const file = input.files && input.files[0];
    if (!file) return;
    if (typeof XLSX === 'undefined') { alert('SheetJS 尚未載入，請檢查網路連線後重新整理'); return; }

    const reader = new FileReader();
    reader.onload = function (e) {
        try {
            const wb = XLSX.read(e.target.result, { type: 'array' });
            const ws = wb.Sheets[wb.SheetNames[0]];
            const rows = XLSX.utils.sheet_to_json(ws, { defval: '' });

            if (!rows.length) { alert('檔案中沒有資料'); return; }

            const newEntries = [];
            for (const row of rows) {
                const word = String(row['原文'] || row['word'] || '').trim();
                const reading = String(row['粵語讀法'] || row['reading'] || '').trim();
                const note = String(row['備註'] || row['note'] || '').trim();
                if (word && reading) {
                    newEntries.push({ id: genId(), word, reading, note });
                }
            }

            if (!newEntries.length) {
                alert('檔案中沒有有效的詞典條目（需包含「原文」和「粵語讀法」欄位）');
                return;
            }

            const existing = dictLoad();
            let final;

            if (existing.length > 0) {
                const overwrite = confirm(
                    `匯入 ${newEntries.length} 筆條目。\n\n` +
                    `確定 = 覆蓋現有詞典（現有 ${existing.length} 筆將被取代）\n` +
                    `取消 = 追加到現有詞典`
                );
                if (overwrite) {
                    final = newEntries;
                } else {
                    final = [...existing, ...newEntries];
                    if (final.length > DICT_MAX) {
                        if (!confirm(`合併後將超過 ${DICT_MAX} 筆上限（現有 ${existing.length} 筆 + 匯入 ${newEntries.length} 筆）。\n多出的條目將被截斷，確定繼續？`)) return;
                        final.length = DICT_MAX;
                    }
                }
            } else {
                final = newEntries.length > DICT_MAX ? newEntries.slice(0, DICT_MAX) : newEntries;
            }

            dictSave(final);
            dictRenderList();
            ttsDictRenderList();
            alert(`成功匯入 ${newEntries.length} 筆條目`);
        } catch (err) {
            alert('匯入失敗：' + err.message);
        }
    };
    reader.readAsArrayBuffer(file);
    input.value = '';
};

// ─── Fetch Models from OpenAI-compat endpoint ─────────────────────────────────

function populateModelOptions(models) {
    const modelSelect = document.getElementById('cantonese-model-select');
    const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    modelSelect.innerHTML = models.map(m => `<option value="${esc(m)}">${esc(m)}</option>`).join('')
        + '<option value="custom">自訂模型...</option>';
}

window.cantoneseFetchModels = async function() {
    const btn = document.getElementById('cantonese-fetch-models-btn');
    const customUrl = (localStorage.getItem('minimax_custom_base_url') || '').trim().replace(/\/+$/, '');
    const customKey = localStorage.getItem('minimax_custom_api_key') || '';
    const dmxKey = localStorage.getItem('minimax_dmxapi_key') || '';

    let url, auth, isCustom = false;
    if (customUrl && customKey) {
        url = `${customUrl}/models`;
        auth = `Bearer ${customKey}`;
        isCustom = true;
    } else if (dmxKey) {
        url = 'https://www.dmxapi.cn/v1/models';
        auth = dmxKey;
    } else {
        alert('請先在設定頁填入自訂 OpenAI 相容 API（Base URL + Key）或 DMXAPI Key');
        return;
    }

    const origText = btn.textContent;
    btn.disabled = true;
    btn.textContent = '取得中...';
    try {
        const res = isCustom
            ? await fetchCustomApi(url, { headers: { 'Authorization': auth } })
            : await fetch(url, { headers: { 'Authorization': auth } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        const models = (data.data || []).map(m => m.id).filter(Boolean).sort();
        if (!models.length) throw new Error('端點未回傳任何模型');

        localStorage.setItem(MODELS_CACHE_KEY, JSON.stringify(models));
        populateModelOptions(models);

        const modelSelect = document.getElementById('cantonese-model-select');
        const modelCustom = document.getElementById('cantonese-model-custom');
        const saved = localStorage.getItem(MODEL_KEY) || '';
        if (models.includes(saved)) {
            modelSelect.value = saved;
            modelCustom.style.display = 'none';
        } else {
            modelSelect.value = 'custom';
            modelCustom.value = saved;
            modelCustom.style.display = 'block';
        }

        btn.textContent = `已取得 ${models.length} 個`;
        setTimeout(() => { btn.textContent = origText; btn.disabled = false; }, 2000);
    } catch (e) {
        alert('取得模型失敗：' + e.message);
        btn.textContent = origText;
        btn.disabled = false;
    }
};

// ─── Init ────────────────────────────────────────────────────────────────────

export { callChatCompletion, getSystemPrompt };
export function init() {
    const modelSelect = document.getElementById('cantonese-model-select');
    const modelCustom = document.getElementById('cantonese-model-custom');

    if (modelSelect && modelCustom) {
        try {
            const cached = JSON.parse(localStorage.getItem(MODELS_CACHE_KEY) || 'null');
            if (Array.isArray(cached) && cached.length) populateModelOptions(cached);
        } catch { /* ignore corrupt cache */ }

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
