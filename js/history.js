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
        btn.closest('.history-card').remove();
        const remaining = document.querySelectorAll('.history-card').length;
        document.getElementById('history-count').textContent = remaining ? `共 ${remaining} 筆` : '';
        if (!remaining) document.getElementById('history-list').innerHTML =
            '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">尚無生成記錄</div>';
    }

    async function historyConfirmClear() {
        if (!confirm('確定要清除所有生成歷史？此操作無法復原。')) return;
        const db = await historyOpenDB();
        await new Promise((resolve, reject) => {
            const req = db.transaction('history', 'readwrite').objectStore('history').clear();
            req.onsuccess = resolve;
            req.onerror = () => reject(req.error);
        });
        document.getElementById('history-list').innerHTML =
            '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">尚無生成記錄</div>';
        document.getElementById('history-count').textContent = '';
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
        if (!items.length) {
            list.innerHTML = '<div style="text-align:center; color:var(--text-secondary); padding:60px 0;">尚無生成記錄</div>';
            document.getElementById('history-count').textContent = '';
            return;
        }
        document.getElementById('history-count').textContent = `共 ${items.length} 筆`;
        const html = await Promise.all(items.map(async item => {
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
    }

    // Expose to window for cross-module access and inline onclick handlers
    window.historySave = _historySave;
    window.historyGetAll = historyGetAll;
    window.historyDeleteItem = _historyDeleteItem;
    window.historyConfirmClear = historyConfirmClear;
    window.historyRender = _historyRender;
    window._historyRender = _historyRender; // for shared.js switchTab

    // Register historySave with shared.js so other modules can import it
    setHistorySaveFn(_historySave);
}
