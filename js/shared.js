// shared.js — Shared utilities and state module for MiniMax AI Studio SPA

// ─── State ───────────────────────────────────────────────────────────────────

export const state = {
    vmAllVoices: { system_voice: [], voice_cloning: [], voice_generation: [] },
    ttsVoiceSelect: null,
    ttsCustomVoice: null
};

// ─── historySave delegation ──────────────────────────────────────────────────
// Other modules (tts.js, music.js, etc.) import historySave from here.
// The actual implementation lives in history.js, which registers itself via setHistorySaveFn.

let _historySaveFn = null;
export function setHistorySaveFn(fn) { _historySaveFn = fn; }
export function historySave(type, label, blob, filename) {
    if (_historySaveFn) return _historySaveFn(type, label, blob, filename);
}

// ─── Functions ───────────────────────────────────────────────────────────────

export function switchTab(tabName) {
    document.querySelectorAll('.nav-item').forEach(el => el.classList.remove('active'));
    document.querySelector(`.nav-item[data-tab="${tabName}"]`).classList.add('active');
    document.querySelectorAll('.view-step').forEach(el => el.classList.remove('active-view'));
    document.getElementById(`view-${tabName}`).classList.add('active-view');
    const root = document.documentElement;
    const tabMap = {
        'tts': ['--tts-accent', '--tts-gradient'],
        'music': ['--music-accent', '--music-gradient'],
        'voice-clone': ['--vc-accent', '--vc-gradient'],
        'voice-design': ['--vd-accent', '--vd-gradient'],
        'history': ['--history-accent', '--history-gradient'],
        'dialog': ['--dialog-accent', '--dialog-gradient'],
        'subtitle': ['--subtitle-accent', '--subtitle-gradient'],
        'settings': ['--settings-accent', '--settings-gradient'],
    };
    if (tabMap[tabName]) {
        root.style.setProperty('--active-accent', `var(${tabMap[tabName][0]})`);
        root.style.setProperty('--active-gradient', `var(${tabMap[tabName][1]})`);
    } else {
        root.style.setProperty('--active-accent', 'var(--voices-accent)');
        root.style.setProperty('--active-gradient', 'var(--voices-gradient)');
    }
    if (tabName === 'history') { window._historyRender && window._historyRender(); }
}

export function toggleSection(id) {
    const content = document.getElementById(id);
    const header = content.previousElementSibling;
    content.classList.toggle('open');
    header.classList.toggle('active');
}

export function hexToUint8Array(hexString) {
    if (hexString.length % 2 !== 0) { console.error('Invalid hex string'); return new Uint8Array(0); }
    const bytes = new Uint8Array(hexString.length / 2);
    for (let i = 0; i < hexString.length; i += 2) { bytes[i / 2] = parseInt(hexString.substr(i, 2), 16); }
    return bytes;
}

const PREVIEW_TEXT = {
    'auto': '你好，這是語音預覽試聽，感謝收聽。',
    'Chinese,Yue': '你好，我係廣東話聲音預覽，多謝收聽。',
    'Chinese': '你好，这是普通话声音预览，感谢收听。',
    'English': 'Hello, this is a voice preview. Thank you for listening.',
    'Portuguese': 'Olá, esta é uma pré-visualização de voz. Obrigado por ouvir.',
    'Arabic': 'مرحبا، هذا معاينة صوتية. شكرا لاستماعك.',
    'Russian': 'Здравствуйте, это предпрослушивание голоса. Спасибо за внимание.',
    'Spanish': 'Hola, esta es una vista previa de voz. Gracias por escuchar.',
    'French': 'Bonjour, ceci est un aperçu vocal. Merci de votre écoute.',
    'German': 'Hallo, dies ist eine Sprachvorschau. Vielen Dank fürs Zuhören.',
    'Turkish': 'Merhaba, bu bir ses önizlemesidir. Dinlediğiniz için teşekkürler.',
    'Dutch': 'Hallo, dit is een voorbeeld van de stem. Bedankt voor het luisteren.',
    'Ukrainian': 'Привіт, це попередній перегляд голосу. Дякую за увагу.',
    'Vietnamese': 'Xin chào, đây là bản xem trước giọng nói. Cảm ơn bạn đã lắng nghe.',
    'Indonesian': 'Halo, ini adalah pratinjau suara. Terima kasih telah mendengarkan.',
    'Japanese': 'こんにちは、これは音声プレビューです。お聴きいただきありがとうございます。',
    'Italian': "Ciao, questa è un'anteprima vocale. Grazie per l'ascolto.",
    'Korean': '안녕하세요, 이것은 음성 미리보기입니다. 들어주셔서 감사합니다.',
    'Thai': 'สวัสดีค่ะ นี่คือตัวอย่างเสียง ขอบคุณที่รับฟัง',
    'Polish': 'Witaj, to jest podgląd głosu. Dziękuję za słuchanie.'
};

export function getPreviewText(boost) { return PREVIEW_TEXT[boost] || PREVIEW_TEXT['auto']; }

export function audioBufferToWav(buffer) {
    const numCh = buffer.numberOfChannels;
    const sr = buffer.sampleRate;
    const len = buffer.length;
    const bytesPerSample = 2;
    const blockAlign = numCh * bytesPerSample;
    const byteRate = sr * blockAlign;
    const dataSize = len * blockAlign;
    const buf = new ArrayBuffer(44 + dataSize);
    const v = new DataView(buf);
    const writeStr = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    writeStr(0, 'RIFF'); v.setUint32(4, 36 + dataSize, true); writeStr(8, 'WAVE');
    writeStr(12, 'fmt '); v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, numCh, true); v.setUint32(24, sr, true); v.setUint32(28, byteRate, true);
    v.setUint16(32, blockAlign, true); v.setUint16(34, bytesPerSample * 8, true);
    writeStr(36, 'data'); v.setUint32(40, dataSize, true);
    let off = 44;
    for (let i = 0; i < len; i++) {
        for (let ch = 0; ch < numCh; ch++) {
            const s = Math.max(-1, Math.min(1, buffer.getChannelData(ch)[i]));
            v.setInt16(off, s < 0 ? s * 32768 : s * 32767, true);
            off += 2;
        }
    }
    return new Blob([buf], { type: 'audio/wav' });
}

// ─── Provider abstraction (official vs dmxapi) ──────────────────────────────

export const PROVIDERS = {
    official: {
        id: 'official',
        name: '官方 MiniMax',
        baseUrl: 'https://api.minimax.io/v1',
        authPrefix: 'Bearer ',
        storageKey: 'minimax_api_key',
    },
    dmxapi: {
        id: 'dmxapi',
        name: 'DMXAPI（非官方）',
        baseUrl: 'https://www.dmxapi.cn/v1',
        authPrefix: '',
        storageKey: 'minimax_dmxapi_key',
    },
    custom: {
        id: 'custom',
        name: '自訂 OpenAI 相容',
        baseUrl: '',
        authPrefix: 'Bearer ',
        storageKey: 'minimax_custom_api_key',
    },
};

export function getCustomBaseUrl() {
    return (localStorage.getItem('minimax_custom_base_url') || '').trim().replace(/\/+$/, '');
}

export function getProviderOrder() {
    const all = ['official', 'dmxapi', 'custom'];
    const saved = (localStorage.getItem('minimax_provider_order') || '')
        .split(',').map(s => s.trim()).filter(id => all.includes(id));
    for (const id of all) if (!saved.includes(id)) saved.push(id);
    return saved;
}

export function getCurrentProvider() {
    return 'official';
}

export function getProviderConfig(id = 'official') {
    const cfg = PROVIDERS[id] || PROVIDERS.official;
    if (cfg.id === 'custom') return { ...cfg, baseUrl: getCustomBaseUrl() };
    return cfg;
}

export function getApiKey() {
    return localStorage.getItem('minimax_api_key') || '';
}

// ─── Internal fetch helper ──────────────────────────────────────────────────

// Custom OpenAI-compat endpoints (e.g. local LLM servers) often lack CORS headers.
// http(s) pages use the same-origin server proxy; file:// standalone tries direct
// first, then falls back to the local dev server proxy (server.js default port).
const CUSTOM_PROXY_FALLBACK = 'http://localhost:8080';

export async function fetchCustomApi(targetUrl, { method = 'GET', headers = {}, body } = {}) {
    if (location.hostname.endsWith('github.io')) {
        throw new Error('GitHub Pages 線上版無法呼叫自訂／本地 LLM 端點（無伺服器代理，且 https 頁面禁止本地 http）。請改用本機版：npm start 後開主應用，或直接開啟 docs/index.html');
    }
    const viaProxy = (base) => fetch(`${base}/api/custom-proxy`, {
        method,
        headers: { ...headers, 'X-Target-URL': targetUrl },
        body,
    });
    if (location.protocol === 'http:' || location.protocol === 'https:') {
        return viaProxy('');
    }
    try {
        return await fetch(targetUrl, { method, headers, body });
    } catch {
        try {
            return await viaProxy(CUSTOM_PROXY_FALLBACK);
        } catch {
            throw new Error('無法呼叫自訂 API（瀏覽器跨域限制）。請先執行 npm start 啟動本機代理（port 8080），或改用主應用頁面');
        }
    }
}

async function _doFetch({ cfg, apiKey, path, method, payload, headers, isFormData, rawResponse, sse, signal, providerId }) {
    const url = `${cfg.baseUrl}${path}`;
    const h = { ...headers };
    if (cfg.authPrefix !== undefined) h['Authorization'] = `${cfg.authPrefix}${apiKey}`;
    if (sse) { h['Accept'] = 'text/event-stream'; h['Cache-Control'] = 'no-cache'; }
    if (!isFormData) h['Content-Type'] = 'application/json';

    const fetchBody = isFormData ? payload : (payload ? JSON.stringify(payload) : undefined);
    const res = cfg.id === 'custom'
        ? await fetchCustomApi(url, { method, headers: h, body: fetchBody })
        : await fetch(url, { method, headers: h, body: fetchBody, signal });

    if (rawResponse) {
        if (!res.ok) {
            const text = await res.text().catch(() => '');
            throw new Error(`${cfg.name} 請求失敗 (${res.status}): ${text.slice(0, 200)}`);
        }
        return { response: res, provider: providerId };
    }

    const contentType = res.headers.get('content-type') || '';
    const isJson = contentType.includes('application/json');
    const data = isJson ? await res.json().catch(() => null) : null;

    if (!res.ok) {
        const msg = (data && data.base_resp && data.base_resp.status_msg) || res.statusText;
        throw new Error(`${cfg.name} 請求失敗 (${res.status}): ${msg}`);
    }
    if (data && data.base_resp && data.base_resp.status_code !== 0) {
        throw new Error(`${cfg.name} 錯誤：${data.base_resp.status_msg || '未知錯誤'}`);
    }
    return { data, provider: providerId };
}

// ─── Public API: try providers in user-configured order, auto-fallback ───────

export async function callMinimax({
    officialPath,
    dmxapiPath,
    method = 'POST',
    body,
    transformBody,
    rawResponse = false,
    sse = false,
    signal,
    noFallback = false,
} = {}) {
    const keys = {
        official: localStorage.getItem('minimax_api_key') || '',
        dmxapi: localStorage.getItem('minimax_dmxapi_key') || '',
        custom: localStorage.getItem('minimax_custom_api_key') || '',
    };
    const customBaseUrl = getCustomBaseUrl();

    if (!keys.official && !keys.dmxapi && !keys.custom) throw new Error('缺少 API Key，請在設定頁填入');

    const isFormData = typeof FormData !== 'undefined' && body instanceof FormData;
    let lastError = null;
    let attempted = false;

    for (const id of getProviderOrder()) {
        // official uses officialPath; dmxapi and custom share OpenAI-compat paths.
        // Callers like TTS pass only transformBody, which resolves the path per provider.
        const path = id === 'official' ? officialPath : dmxapiPath;
        if (!keys[id]) continue;
        if (id === 'official' && !path) continue;
        if (id !== 'official' && !path && !transformBody) continue;
        if (id === 'custom' && !customBaseUrl) continue;
        // custom provider is LLM-only (Cantonese conversion), not TTS/music
        if (id === 'custom' && path !== '/chat/completions') continue;

        const cfg = id === 'custom' ? { ...PROVIDERS.custom, baseUrl: customBaseUrl } : PROVIDERS[id];

        let payload = body;
        let resolvedPath = path;
        let useRawResponse = rawResponse;
        if (transformBody) {
            const t = transformBody(payload, id === 'official' ? 'official' : 'dmxapi');
            if (t && typeof t === 'object' && ('body' in t || 'path' in t)) {
                if ('body' in t) payload = t.body;
                if ('path' in t && t.path) resolvedPath = t.path;
            } else { payload = t; }
        }
        if (!resolvedPath) continue;
        // speech-2.6 OpenAI-compat /audio/speech returns binary audio
        if (id !== 'official' && resolvedPath === '/audio/speech') useRawResponse = true;

        attempted = true;
        try {
            return await _doFetch({
                cfg, apiKey: keys[id],
                path: resolvedPath, method, payload, headers: {}, isFormData,
                rawResponse: useRawResponse, sse, signal, providerId: id,
            });
        } catch (e) {
            if (e.name === 'AbortError') throw e;
            lastError = e;
            if (noFallback) throw e;
        }
    }

    if (!attempted) throw new Error('缺少可用的 API Key 或端點路徑');
    throw lastError;
}

// dmxapi 只支援 speech-2.6 / speech-2.8（以及 music-2.5、minimax-clone-lastversion）。
// 舊模型 speech-01 / speech-02 / speech-2.5 未在文件列出。
export function isDmxapiSupportedModel(model) {
    if (!model) return false;
    return model.startsWith('speech-2.6') || model.startsWith('speech-2.8') ||
        model === 'music-2.5' || model === 'minimax-clone-lastversion';
}

// dmxapi 只支援 SSE 串流（例如 music-2.5）。從 SSE 事件流累計 hex 音訊，回傳 { blob, format, info }。
// Events we expect:
//   event: response.created / response.in_progress
//   event: response.output_text.delta   data: {"delta":"<hex>"}
//   event: response.output_text.done    data: {"text":"<hex-final>"}
//   event: response.completed           data: {...full object, usage, extra_info...}
export async function streamSseHexAudio({ response, onProgress, fallbackFormat = 'mp3', signal }) {
    if (!response.body || typeof response.body.getReader !== 'function') {
        throw new Error('此環境不支援串流讀取');
    }
    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let hex = '';
    let buffer = '';
    let lastEventType = '';
    let completedData = null;

    const processLines = (chunk) => {
        buffer += chunk;
        const lines = buffer.split('\n');
        buffer = lines.pop();
        for (const raw of lines) {
            const line = raw.trim();
            if (!line) continue;
            if (line.startsWith('event:')) {
                lastEventType = line.slice(6).trim();
                continue;
            }
            if (!line.startsWith('data:')) continue;
            const payload = line.slice(5).trim();
            if (!payload || payload === '[DONE]') continue;
            let obj = null;
            try { obj = JSON.parse(payload); } catch { continue; }
            if (lastEventType === 'response.output_text.delta') {
                if (typeof obj.delta === 'string') hex += obj.delta;
                if (onProgress) onProgress({ hexLength: hex.length });
            } else if (lastEventType === 'response.output_text.done') {
                if (typeof obj.text === 'string' && obj.text.length > hex.length) hex = obj.text;
            } else if (lastEventType === 'response.completed') {
                completedData = obj;
            } else if (lastEventType === 'response.failed') {
                throw new Error(`SSE failed: ${obj?.error?.message || obj?.message || JSON.stringify(obj)}`);
            }
        }
    };

    try {
        while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            processLines(decoder.decode(value, { stream: true }));
        }
        processLines(decoder.decode());
    } catch (e) {
        if (e.name === 'AbortError') throw new Error('已取消串流');
        throw e;
    }

    if (!hex) throw new Error('SSE 串流未收到任何音訊資料');
    const bytes = hexToUint8Array(hex);
    const info = completedData?.extra_info || completedData?.usage || null;
    return { blob: new Blob([bytes], { type: `audio/${fallbackFormat}` }), format: fallbackFormat, info };
}

// ─── TTS cross-module helpers ────────────────────────────────────────────────

// Collect optional TTS extras from DOM (emotion / sound_effects / voice_modify).
export function ttsBuildExtras() {
    const extras = {};
    const emotionEl = document.getElementById('tts-emotion');
    if (emotionEl && emotionEl.value) extras.emotion = emotionEl.value;
    const soundEffectsEl = document.getElementById('tts-sound-effects');
    if (soundEffectsEl && soundEffectsEl.value) extras.sound_effects = soundEffectsEl.value;
    const timbreEl = document.getElementById('tts-timbre');
    const modifyPitchEl = document.getElementById('tts-voice-modify-pitch');
    const intensityEl = document.getElementById('tts-intensity');
    const hasModify = (timbreEl && parseInt(timbreEl.value) !== 0) ||
        (modifyPitchEl && parseInt(modifyPitchEl.value) !== 0) ||
        (intensityEl && parseInt(intensityEl.value) !== 0);
    if (hasModify) {
        extras.voice_modify = {};
        if (timbreEl) extras.voice_modify.timbre = parseInt(timbreEl.value);
        if (modifyPitchEl) extras.voice_modify.pitch = parseInt(modifyPitchEl.value);
        if (intensityEl) extras.voice_modify.intensity = parseInt(intensityEl.value);
    }
    return extras;
}

// Decode a TTS response. Accepts either:
//   - { data: {...} }          JSON response with data.audio (hex) + extra_info
//   - { response: Response }   raw binary audio stream (content-type audio/*)
// DMXAPI /responses 會多包一層：{ data: { data: { audio, status }, extra_info, usage, ... } }
// 官方 /t2a_v2：{ data: { audio, extra_info, ... }, base_resp: {...} }
// Resolves to { blob, format, info }.
export async function ttsResolveAudio(result, fallbackFormat = 'mp3') {
    if (result.response) {
        const ct = result.response.headers.get('content-type') || '';
        let format = fallbackFormat;
        if (ct.includes('wav')) format = 'wav';
        else if (ct.includes('mpeg') || ct.includes('mp3')) format = 'mp3';
        const buf = await result.response.arrayBuffer();
        return { blob: new Blob([buf], { type: `audio/${format}` }), format, info: null };
    }
    const outer = result.data || {};
    // dmxapi nests actual payload inside outer.data
    const payload = (outer.data && typeof outer.data === 'object' && outer.data.audio)
        ? outer.data
        : outer;
    if (!payload || !payload.audio) {
        console.warn('[ttsResolveAudio] 回應缺少 audio，完整 result:', result);
        throw new Error('回應缺少 audio 資料（請開 Console 查看完整回應，可能是 DMXAPI 結構不同）');
    }
    const bytes = hexToUint8Array(payload.audio);
    const format = payload.audio_setting?.format || fallbackFormat;
    const info = outer.extra_info || payload.extra_info || null;
    return {
        blob: new Blob([bytes], { type: `audio/${format}` }),
        format,
        info,
    };
}

// Build official-shape TTS payload. Callers pass through callMinimax with transformBody
// to adapt for dmxapi paths (speech-2.6 OpenAI-compat vs speech-2.8 /responses).
export function ttsBuildOfficialPayload({ model, text, voiceId, speed, vol, audioFormat, languageBoost, extras }) {
    return {
        model,
        text,
        stream: false,
        voice_setting: { voice_id: voiceId, speed, vol, pitch: 0 },
        audio_setting: { sample_rate: 32000, bitrate: 128000, format: audioFormat, channel: 1 },
        language_boost: languageBoost,
        output_format: 'hex',
        ...(extras || {}),
    };
}

// Transform an official-shape TTS payload for the active provider.
// Returns { path, body } so callMinimax can override endpoint and body together.
// dmxapi speech-2.6 → OpenAI-compatible /audio/speech (binary stream, simple fields).
// dmxapi speech-2.8 → /responses (same shape as official, text→input).
// official            → /t2a_v2 (unchanged).
export function ttsTransformForProvider(payload, providerId) {
    if (providerId !== 'dmxapi') {
        return { path: '/t2a_v2', body: payload };
    }
    const model = payload.model || '';
    if (model.startsWith('speech-2.6')) {
        return {
            path: '/audio/speech',
            body: {
                model: payload.model,
                input: payload.text,
                voice: payload.voice_setting?.voice_id,
            },
        };
    }
    if (model.startsWith('speech-2.8')) {
        const { text, ...rest } = payload;
        return { path: '/responses', body: { ...rest, input: text } };
    }
    throw new Error(`DMXAPI 不支援模型 ${model}，請切換 speech-2.6 或 speech-2.8`);
}

// ─── Voice datalists ────────────────────────────────────────────────────────

export function updateCustomVoiceDatalists() {
    const options = [];
    const order = [
        { list: state.vmAllVoices.voice_cloning, label: '複製' },
        { list: state.vmAllVoices.voice_generation, label: '生成' },
        { list: state.vmAllVoices.system_voice, label: '系統' }
    ];
    for (const { list, label } of order) {
        for (const v of list) {
            const name = v.voice_name ? ` (${v.voice_name})` : '';
            options.push(`<option value="${v.voice_id}">[${label}] ${v.voice_id}${name}</option>`);
        }
    }
    const html = options.join('');
    const ttsDl = document.getElementById('datalist-custom-voices');
    if (ttsDl) ttsDl.innerHTML = html;
    document.querySelectorAll('[id^="datalist-dialog-custom-voice-"]').forEach(dl => {
        dl.innerHTML = html;
    });
}

// ─── Init ────────────────────────────────────────────────────────────────────

export function init() {
    const officialInput = document.getElementById('global-api-key');
    const dmxapiInput = document.getElementById('dmxapi-api-key');
    const customUrlInput = document.getElementById('custom-api-base-url');
    const customKeyInput = document.getElementById('custom-api-key');
    const clearBtn = document.getElementById('clear-api-key');

    if (officialInput) {
        const savedOfficial = localStorage.getItem('minimax_api_key');
        if (savedOfficial) officialInput.value = savedOfficial;
        officialInput.addEventListener('input', (e) => {
            localStorage.setItem('minimax_api_key', e.target.value);
        });
    }

    if (dmxapiInput) {
        const savedDmx = localStorage.getItem('minimax_dmxapi_key');
        if (savedDmx) dmxapiInput.value = savedDmx;
        dmxapiInput.addEventListener('input', (e) => {
            localStorage.setItem('minimax_dmxapi_key', e.target.value);
        });
    }

    if (customUrlInput) {
        customUrlInput.value = localStorage.getItem('minimax_custom_base_url') || '';
        customUrlInput.addEventListener('input', (e) => {
            localStorage.setItem('minimax_custom_base_url', e.target.value);
        });
    }

    if (customKeyInput) {
        const savedCustom = localStorage.getItem('minimax_custom_api_key');
        if (savedCustom) customKeyInput.value = savedCustom;
        customKeyInput.addEventListener('input', (e) => {
            localStorage.setItem('minimax_custom_api_key', e.target.value);
        });
    }

    // Provider priority order (three selects, swap on duplicate)
    const orderSelects = [1, 2, 3].map(i => document.getElementById('provider-order-' + i));
    if (orderSelects.every(Boolean)) {
        const order = getProviderOrder();
        orderSelects.forEach((sel, i) => {
            sel.innerHTML = Object.values(PROVIDERS)
                .map(p => `<option value="${p.id}">${p.name}</option>`).join('');
            sel.value = order[i];
            sel.dataset.prev = sel.value;
            sel.addEventListener('change', () => {
                const dup = orderSelects.find(s => s !== sel && s.value === sel.value);
                if (dup) { dup.value = sel.dataset.prev; dup.dataset.prev = dup.value; }
                sel.dataset.prev = sel.value;
                localStorage.setItem('minimax_provider_order', orderSelects.map(s => s.value).join(','));
            });
        });
    }

    if (clearBtn) {
        clearBtn.addEventListener('click', () => {
            if (officialInput) officialInput.value = '';
            localStorage.removeItem('minimax_api_key');
            if (dmxapiInput) dmxapiInput.value = '';
            localStorage.removeItem('minimax_dmxapi_key');
            if (customUrlInput) customUrlInput.value = '';
            localStorage.removeItem('minimax_custom_base_url');
            if (customKeyInput) customKeyInput.value = '';
            localStorage.removeItem('minimax_custom_api_key');
        });
    }

    window.switchTab = switchTab;
    window.toggleSection = toggleSection;
}
