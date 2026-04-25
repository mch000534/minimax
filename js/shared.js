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

export function getApiKey() { return document.getElementById('global-api-key').value; }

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
    // Load API Key from localStorage
    const savedApiKey = localStorage.getItem('minimax_api_key');
    if (savedApiKey) {
        document.getElementById('global-api-key').value = savedApiKey;
    }
    // Save API Key to localStorage on input
    document.getElementById('global-api-key').addEventListener('input', (e) => {
        localStorage.setItem('minimax_api_key', e.target.value);
    });
    // Clear API Key
    document.getElementById('clear-api-key').addEventListener('click', () => {
        document.getElementById('global-api-key').value = '';
        localStorage.removeItem('minimax_api_key');
    });
    // Expose to window for inline onclick
    window.switchTab = switchTab;
    window.toggleSection = toggleSection;
}
