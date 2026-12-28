// history.js — Generation History (IndexedDB) module for MiniMax AI Studio SPA

import { setHistorySaveFn } from './shared.js';

export function historySave(type, label, blob, filename) {
    // Delegated to window.historySave after init()
    if (window.historySave) return window.historySave(type, label, blob, filename);
}

export function historyRender() {
    // Delegated to window.historyRender after init()
    if (window.historyRender) return window.historyRender();
}

export function init() {
    let _lastItems = [];
    let _filterType = 'all';
    let _filterQuery = '';

    function historyOpenDB() {
        return new Promise((resolve, reject) => {
            const req = indexedDB.open('minimax_history_db', 1);
            req.onupgradeneeded = e => {
                const store = e.target.result.createObjectStore('history', { keyPath: 'id', autoIncrement: true });
                store.createIndex('timestamp', 'timestamp', { unique: false });
            };
            req.onsuccess = e => resolve(e.target.result);
            req.onerror = e => reject(e.target.error);
        });
    }

    async function _historySave(type, label, blob, filename) {
        try {
            const db = await historyOpenDB();
            await new Promise((resolve, reject) => {
                const req = db.transaction('history', 'readwrite')
                    .objectStore('history')
                    .add({ type, label, blob, filename, timestamp: Date.now() });
                req.onsuccess = () => resolve();
                req.onerror = () => reject(req.error);
            });
        } catch (e) { console.warn('[history] 儲存失敗', e); }
    }

    async function historyGetAll() {
        const db = await historyOpenDB();
        return new Promise((resolve, reject) => {
            const req = db.transaction('history', 'readonly').objectStore('history').getAll();
            req.onsuccess = () => resolve([...req.result].reverse());
            req.onerror = () => reject(req.error);
        });
    }

    async function _historyDeleteItem(id, btn) {
        btn.disabled = true;
        const db = await historyOpenDB();
        await new Promise((resolve, reject) => {
            const req = db.transaction('history', 'readwrite').objectStore('history').delete(id);
            req.onsuccess = resolve;
            req.onerror = () => reject(req.error);
        });
        await _historyRender();
    }

    async function historyConfirmClear() {
        if (!confirm('確定要清除所有生成歷史？此操作無法復原。')) return;
        const db = await historyOpenDB();
        await new Promise((resolve, reject) => {
            const req = db.transaction('history', 'readwrite').objectStore('history').clear();
            req.onsuccess = resolve;
            req.onerror = () => reject(req.error);
        });
        await _historyRender();
    }

    // ─── Category filter / search ──────────────────────────────────────────────

    function historySetFilter(type) {
        _filterType = type;
        _historyRender();
    }

    function historySetQuery(q) {
        _filterQuery = q;
        _historyRender();
    }

    function applyHistoryFilter(items) {
        const q = _filterQuery.trim().toLowerCase();
        return items.filter(i =>
            (_filterType === 'all' || i.type === _filterType) &&
            (!q || (i.label || '').toLowerCase().includes(q) || (i.filename || '').toLowerCase().includes(q)));
    }

    // ─── Batch operations ──────────────────────────────────────────────────────

    function historyUpdateSelection() {
        const boxes = [...document.querySelectorAll('.history-select')];
        const checked = boxes.filter(b => b.checked);
        document.getElementById('history-selected-count').textContent = `已選 ${checked.length} 筆`;
        const all = document.getElementById('history-select-all');
        all.checked = boxes.length > 0 && checked.length === boxes.length;
        all.indeterminate = checked.length > 0 && checked.length < boxes.length;
    }

    function historyToggleSelectAll(checked) {
        document.querySelectorAll('.history-select').forEach(b => { b.checked = checked; });
        historyUpdateSelection();
    }

    function getSelectedItems() {
        const ids = new Set([...document.querySelectorAll('.history-select:checked')].map(b => parseInt(b.dataset.id)));
        return _lastItems.filter(i => ids.has(i.id));
    }

    async function historyBatchDelete() {
        const items = getSelectedItems();
        if (!items.length) { alert('請先勾選要刪除的記錄'); return; }
        if (!confirm(`確定刪除選取的 ${items.length} 筆記錄？此操作無法復原。`)) return;
        const db = await historyOpenDB();
        await new Promise((resolve, reject) => {
            const tx = db.transaction('history', 'readwrite');
            const store = tx.objectStore('history');
            items.forEach(i => store.delete(i.id));
            tx.oncomplete = resolve;
            tx.onerror = () => reject(tx.error);
        });
        await _historyRender();
    }

    async function historyBatchDownload() {
        const items = getSelectedItems();
        if (!items.length) { alert('請先勾選要下載的記錄'); return; }
        if (typeof JSZip === 'undefined') { alert('JSZip 尚未載入，請確認網路連線後重新整理'); return; }
        const zip = new JSZip();
        const usedNames = new Set();
        for (const item of items) {
            let name = item.filename;
            if (usedNames.has(name)) {
                const dot = name.lastIndexOf('.');
                name = `${name.slice(0, dot)}_${item.id}${name.slice(dot)}`;
            }
            usedNames.add(name);
            zip.file(name, item.blob);
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `history_${items.length}items_${Date.now()}.zip`;
        a.click();
        URL.revokeObjectURL(url);
    }

    const HISTORY_TYPE_MAP = {
        tts:          { label: 'TTS',    color: 'var(--tts-accent)'  },
        music:        { label: '音樂',   color: 'var(--music-accent)' },
        voice_design: { label: '聲音設計', color: 'var(--vd-accent)'  },
        dialog:       { label: '對話合成', color: 'var(--dialog-accent)' },
        subtitle:     { label: '字幕配音', color: 'var(--subtitle-accent)' },
    };

    async function _historyRender() {
        const list = document.getElementById('history-list');
        list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">載入中…</div>';
        const items = await historyGetAll();
        _lastItems = items;

        document.querySelectorAll('.history-filter-chip').forEach(c => {
            const active = c.dataset.type === _filterType;
            c.style.background = active ? 'var(--history-accent)' : '';
            c.style.color = active ? '#fff' : '';
            c.style.borderColor = active ? 'var(--history-accent)' : '';
        });

        if (!items.length) {
            list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">尚無生成記錄</div>';
            document.getElementById('history-count').textContent = '';
            document.getElementById('history-batch-bar').style.display = 'none';
            return;
        }

        const filtered = applyHistoryFilter(items);
        document.getElementById('history-count').textContent = filtered.length === items.length
            ? `共 ${items.length} 筆`
            : `顯示 ${filtered.length} / 共 ${items.length} 筆`;

        if (!filtered.length) {
            list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">沒有符合的記錄</div>';
            document.getElementById('history-batch-bar').style.display = 'none';
            return;
        }

        const html = await Promise.all(filtered.map(async item => {
            const t = HISTORY_TYPE_MAP[item.type] || { label: item.type, color: 'var(--text-secondary)' };
            const date = new Date(item.timestamp).toLocaleString('zh-TW');
            const url = URL.createObjectURL(item.blob);
            const ext = item.filename.split('.').pop().toUpperCase();
            const isSrt = ext === 'SRT';
            let preview = '';
            if (isSrt) {
                const text = await item.blob.text();
                const escaped = text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
                preview = `<pre style="background:var(--input-bg); padding:10px; border-radius:6px; font-size:12px; max-height:150px; overflow:auto; margin:8px 0; white-space:pre-wrap; color:var(--text-secondary);">${escaped}</pre>`;
            } else {
                preview = `<audio controls src="${url}" style="width:100%; margin:8px 0;"></audio>`;
            }
            return `<div class="history-card" data-id="${item.id}">
                <div class="history-card-header">
                    <input type="checkbox" class="history-select" data-id="${item.id}" onchange="historyUpdateSelection()" style="width:15px; height:15px; cursor:pointer; accent-color:var(--history-accent);">
                    <span class="history-badge" style="background:${t.color}22; color:${t.color}; border:1px solid ${t.color}44;">${t.label}</span>
                    <span class="history-label" title="${item.label}">${item.label}</span>
                    <span class="history-time">${date}</span>
                </div>
                ${preview}
                <div style="display:flex; gap:8px;">
                    <a href="${url}" download="${item.filename}" class="history-dl-btn">↓ 下載 ${ext}</a>
                    <button class="history-del-btn" onclick="historyDeleteItem(${item.id}, this)">刪除</button>
                </div>
            </div>`;
        }));
        list.innerHTML = html.join('');
        document.getElementById('history-batch-bar').style.display = 'flex';
        document.getElementById('history-select-all').checked = false;
        historyUpdateSelection();
    }

    // Expose to window for cross-module access and inline onclick handlers
    window.historySave = _historySave;
    window.historyGetAll = historyGetAll;
    window.historyDeleteItem = _historyDeleteItem;
    window.historyConfirmClear = historyConfirmClear;
    window.historyRender = _historyRender;
    window._historyRender = _historyRender; // for shared.js switchTab
    window.historyUpdateSelection = historyUpdateSelection;
    window.historyToggleSelectAll = historyToggleSelectAll;
    window.historyBatchDelete = historyBatchDelete;
    window.historyBatchDownload = historyBatchDownload;
    window.historySetFilter = historySetFilter;
    window.historySetQuery = historySetQuery;

    // Register historySave with shared.js so other modules can import it
    setHistorySaveFn(_historySave);
}
