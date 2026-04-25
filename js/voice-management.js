import { state, hexToUint8Array, getApiKey, switchTab, getPreviewText, updateCustomVoiceDatalists } from './shared.js';

let vmCurrentFilter = 'all';

export function init() {
    // Expose functions to window for inline onclick handlers
    window.vmFetchVoices = vmFetchVoices;
    window.vmSetFilter = vmSetFilter;
    window.vmPreviewVoice = vmPreviewVoice;
    window.vmDeleteVoice = vmDeleteVoice;
    window.vmUseVoice = vmUseVoice;
}

function vmSetFilter(type) {
    vmCurrentFilter = type;
    document.querySelectorAll('.vm-tab').forEach(t => t.classList.toggle('active', t.dataset.type === type));
    vmRenderList();
}

async function vmFetchVoices() {
    const apiKey = getApiKey();
    if (!apiKey) { alert('請先輸入 API Key'); return; }

    const btn = document.getElementById('vm-refresh-btn');
    const spinner = document.getElementById('vm-refresh-spinner');
    const statusEl = document.getElementById('vm-status');

    btn.disabled = true;
    spinner.style.display = 'inline-block';
    statusEl.textContent = '載入中...';
    statusEl.style.color = 'var(--text-secondary)';

    try {
        const resp = await fetch('https://api.minimax.io/v1/get_voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
            body: JSON.stringify({ voice_type: 'all' })
        });
        const data = await resp.json();
        if (data.base_resp && data.base_resp.status_code !== 0) throw new Error(data.base_resp.status_msg);

        state.vmAllVoices.system_voice = data.system_voice || [];
        state.vmAllVoices.voice_cloning = data.voice_cloning || [];
        state.vmAllVoices.voice_generation = data.voice_generation || [];

        const total = state.vmAllVoices.system_voice.length + state.vmAllVoices.voice_cloning.length + state.vmAllVoices.voice_generation.length;
        statusEl.textContent = `共 ${total} 個聲音（系統 ${state.vmAllVoices.system_voice.length} / 複製 ${state.vmAllVoices.voice_cloning.length} / 生成 ${state.vmAllVoices.voice_generation.length}）`;
        statusEl.style.color = '#51cf66';

        vmRenderList();
        updateCustomVoiceDatalists();
    } catch (e) {
        statusEl.textContent = '載入失敗：' + e.message;
        statusEl.style.color = '#ff6b6b';
    } finally {
        btn.disabled = false;
        spinner.style.display = 'none';
    }
}

function vmRenderList() {
    const list = document.getElementById('vm-voice-list');
    let voices = [];

    if (vmCurrentFilter === 'all') {
        state.vmAllVoices.voice_cloning.forEach(v => voices.push({ ...v, _type: 'voice_cloning' }));
        state.vmAllVoices.voice_generation.forEach(v => voices.push({ ...v, _type: 'voice_generation' }));
        state.vmAllVoices.system_voice.forEach(v => voices.push({ ...v, _type: 'system' }));
    } else if (vmCurrentFilter === 'voice_cloning') {
        state.vmAllVoices.voice_cloning.forEach(v => voices.push({ ...v, _type: 'voice_cloning' }));
    } else if (vmCurrentFilter === 'voice_generation') {
        state.vmAllVoices.voice_generation.forEach(v => voices.push({ ...v, _type: 'voice_generation' }));
    } else if (vmCurrentFilter === 'system') {
        state.vmAllVoices.system_voice.forEach(v => voices.push({ ...v, _type: 'system' }));
    }

    if (voices.length === 0) {
        list.innerHTML = '<div class="vm-empty">此分類沒有聲音</div>';
        return;
    }

    const badgeMap = {
        system: ['badge-system', '系統'],
        voice_cloning: ['badge-cloning', '複製'],
        voice_generation: ['badge-generation', '生成']
    };

    list.innerHTML = voices.map((v, i) => {
        const [badgeClass, badgeLabel] = badgeMap[v._type];
        const canDelete = v._type !== 'system';
        const displayName = v.voice_name ? `<span style="color:var(--text-secondary); font-size:11px; margin-left:6px;">${v.voice_name}</span>` : '';
        const dateStr = v.created_time ? `<span>${v.created_time}</span>` : '';
        const desc = v.description && v.description.length > 0 ? `<span style="display:block; margin-top:2px; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; max-width:200px;" title="${v.description[0]}">${v.description[0]}</span>` : '';

        return `<div class="voice-card" style="flex-direction:column; align-items:stretch;">
            <div style="display:flex; align-items:center; gap:12px;">
                <div class="voice-card-info">
                    <div class="voice-card-id">${v.voice_id}${displayName}</div>
                    <div class="voice-card-meta">${dateStr}${desc}</div>
                </div>
                <span class="voice-badge ${badgeClass}">${badgeLabel}</span>
                <div class="voice-card-actions">
                    <button class="vm-preview-btn" id="vm-prev-btn-${i}-yue" onclick="vmPreviewVoice('${v.voice_id}',${i},'yue')">粵</button>
                    <button class="vm-preview-btn" id="vm-prev-btn-${i}-zh" onclick="vmPreviewVoice('${v.voice_id}',${i},'zh')">普</button>
                    <button class="vm-preview-btn" id="vm-prev-btn-${i}-en" onclick="vmPreviewVoice('${v.voice_id}',${i},'en')">EN</button>
                    <button class="vm-use-btn" onclick="vmUseVoice('${v.voice_id}')">套用</button>
                    ${canDelete ? `<button class="vm-del-btn" onclick="vmDeleteVoice('${v.voice_id}','${v._type}',this)">刪除</button>` : ''}
                </div>
            </div>
            <div class="vm-audio-row" id="vm-audio-row-${i}">
                <audio id="vm-audio-${i}" controls></audio>
            </div>
        </div>`;
    }).join('');
}

const VM_PREVIEW_LANG = {
    yue: { text: '你好，我係廣東話聲音預覽，多謝收聽。', boost: 'Chinese,Yue', label: '粵' },
    zh:  { text: '你好，这是普通话声音预览，感谢收听。', boost: 'Chinese',     label: '普' },
    en:  { text: 'Hello, this is an English voice preview. Thank you for listening.', boost: 'English', label: 'EN' }
};

async function vmPreviewVoice(voiceId, idx, lang) {
    const apiKey = getApiKey();
    if (!apiKey) { alert('請先輸入 API Key'); return; }

    const { text, boost, label } = VM_PREVIEW_LANG[lang];
    const btn = document.getElementById(`vm-prev-btn-${idx}-${lang}`);
    const audioEl = document.getElementById(`vm-audio-${idx}`);
    const audioRow = document.getElementById(`vm-audio-row-${idx}`);

    // Disable all three preview buttons for this card
    ['yue','zh','en'].forEach(l => {
        const b = document.getElementById(`vm-prev-btn-${idx}-${l}`);
        if (b) b.disabled = true;
    });
    btn.textContent = '…';

    try {
        const resp = await fetch('https://api.minimax.io/v1/t2a_v2', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
            body: JSON.stringify({
                model: document.getElementById('tts-model').value,
                text,
                stream: false,
                voice_setting: { voice_id: voiceId, speed: 1, vol: 1, pitch: 0 },
                audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
                language_boost: boost,
                output_format: 'hex'
            })
        });
        const result = await resp.json();
        if (result.base_resp && result.base_resp.status_code !== 0) throw new Error(result.base_resp.status_msg);

        const hex = result.data.audio;
        const bytes = new Uint8Array(hex.length / 2);
        for (let i = 0; i < hex.length; i += 2) bytes[i / 2] = parseInt(hex.substr(i, 2), 16);
        if (audioEl.src) URL.revokeObjectURL(audioEl.src);
        audioEl.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mp3' }));
        audioRow.style.display = 'block';
        audioEl.play();
    } catch (e) {
        alert('試聽失敗：' + e.message);
    } finally {
        ['yue','zh','en'].forEach(l => {
            const b = document.getElementById(`vm-prev-btn-${idx}-${l}`);
            if (b) { b.disabled = false; b.textContent = VM_PREVIEW_LANG[l].label; }
        });
    }
}

function vmUseVoice(voiceId) {
    state.ttsVoiceSelect.value = 'custom';
    state.ttsCustomVoice.style.display = 'block';
    state.ttsCustomVoice.value = voiceId;
    switchTab('tts');
}

async function vmDeleteVoice(voiceId, voiceType, btn) {
    if (!confirm(`確定要刪除聲音「${voiceId}」？\n⚠️ 刪除後無法復原，且此 voice_id 不可再使用。`)) return;

    const apiKey = getApiKey();
    btn.disabled = true;
    btn.textContent = '刪除中...';

    try {
        const resp = await fetch('https://api.minimax.io/v1/delete_voice', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
            body: JSON.stringify({ voice_type: voiceType, voice_id: voiceId })
        });
        const data = await resp.json();
        if (data.base_resp && data.base_resp.status_code !== 0) throw new Error(data.base_resp.status_msg);

        // Remove from local cache and re-render
        if (voiceType === 'voice_cloning') {
            state.vmAllVoices.voice_cloning = state.vmAllVoices.voice_cloning.filter(v => v.voice_id !== voiceId);
        } else {
            state.vmAllVoices.voice_generation = state.vmAllVoices.voice_generation.filter(v => v.voice_id !== voiceId);
        }
        vmRenderList();

        const statusEl = document.getElementById('vm-status');
        statusEl.textContent = `已刪除「${voiceId}」`;
        statusEl.style.color = '#51cf66';
    } catch (e) {
        btn.disabled = false;
        btn.textContent = '刪除';
        alert('刪除失敗：' + e.message);
    }
}
