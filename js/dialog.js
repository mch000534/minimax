// dialog.js — Dialog Synthesis Logic Module for MiniMax AI Studio SPA

import {
    state,
    hexToUint8Array,
    historySave,
    audioBufferToWav,
    getPreviewText,
    switchTab,
    updateCustomVoiceDatalists,
    callMinimax,
    ttsResolveAudio,
    ttsBuildOfficialPayload,
    ttsTransformForProvider,
} from './shared.js';
import { callChatCompletion, getSystemPrompt } from './cantonese.js';

// ─── Module-scoped Variables ────────────────────────────────────────────────────

let dialogParsedData = null;
let dialogSpeakerMap = {};
let dialogAudioBlob = null;
let draggedRow = null;
let dialogDeletedItem = null;
let dialogGeneratedAudios = {};
let dialogLastSrtContent = null;
let dialogLastBuffers = null;

// ─── Voice Options ──────────────────────────────────────────────────────────────

export const dialogVoiceOptions = `
    <optgroup label="Cantonese (粵語)">
        <option value="Cantonese_GentleLady">Gentle Lady (溫柔女士)</option>
        <option value="Cantonese_PlayfulMan">Playful Man (俏皮男聲)</option>
        <option value="Cantonese_CuteGirl">Cute Girl (可愛女聲)</option>
        <option value="Cantonese_KindWoman">Kind Woman (親切女士)</option>
        <option value="Cantonese_podacast_host_1">Podcast Host (播客主持)</option>
    </optgroup>
    <optgroup label="Chinese (中文)">
        <option value="Chinese (Mandarin)_Lyrical_Voice">Lyrical Voice (抒情女聲)</option>
        <option value="Chinese (Mandarin)_HK_Flight_Attendant">HK Flight Attendant (香港空姐)</option>
        <option value="Chinese (Mandarin)_News_Anchor">News Anchor (新聞主播)</option>
        <option value="Chinese (Mandarin)_Male_Announcer">Male Announcer (男播音員)</option>
        <option value="Chinese (Mandarin)_Radio_Host">Radio Host (電台主持)</option>
        <option value="Chinese (Mandarin)_Warm_Girl">Warm Girl (溫暖女孩)</option>
        <option value="Chinese (Mandarin)_Sweet_Lady">Sweet Lady (甜美女聲)</option>
        <option value="Chinese (Mandarin)_Gentleman">Gentleman (紳士)</option>
        <option value="Chinese (Mandarin)_Wise_Women">Wise Women (智慧女性)</option>
        <option value="Chinese (Mandarin)_Mature_Woman">Mature Woman (成熟女性)</option>
        <option value="Chinese (Mandarin)_Unrestrained_Young_Man">Unrestrained Young Man (不羈青年)</option>
        <option value="Chinese (Mandarin)_Cute_Spirit">Cute Spirit (可愛精靈)</option>
        <option value="Arrogant_Miss">Arrogant Miss (傲慢小姐)</option>
        <option value="Robot_Armor">Robot Armor (機器人)</option>
    </optgroup>
    <optgroup label="English (英文)">
        <option value="English_expressive_narrator">Expressive Narrator (富表現力旁白)</option>
        <option value="English_Graceful_Lady">Graceful Lady (優雅女士)</option>
        <option value="English_radiant_girl">Radiant Girl (陽光女孩)</option>
        <option value="English_Insightful_Speaker">Insightful Speaker (有見地的講者)</option>
        <option value="English_Persuasive_Man">Persuasive Man (有說服力的男聲)</option>
        <option value="English_Lucky_Robot">Lucky Robot (幸運機器人)</option>
        <option value="English_FriendlyPerson">Friendly Guy (友善男聲)</option>
        <option value="English_CalmWoman">Calm Woman (冷靜女性)</option>
        <option value="English_PatientMan">Patient Man (耐心男聲)</option>
        <option value="English_ManWithDeepVoice">Man With Deep Voice (深沉男聲)</option>
        <option value="English_Wiselady">Wise Lady (智慧女士)</option>
        <option value="English_CaptivatingStoryteller">Captivating Storyteller (迷人說書人)</option>
        <option value="English_Comedian">Comedian (喜劇演員)</option>
    </optgroup>
    <optgroup label="Japanese (日文)">
        <option value="Japanese_GracefulMaiden">Graceful Maiden (優雅少女)</option>
        <option value="Japanese_KindLady">Kind Lady (親切女士)</option>
        <option value="Japanese_CalmLady">Calm Lady (冷靜女士)</option>
        <option value="Japanese_OptimisticYouth">Optimistic Youth (樂觀青年)</option>
        <option value="Japanese_Whisper_Belle">Whisper Belle (低語美女)</option>
    </optgroup>
    <optgroup label="Korean (韓文)">
        <option value="Korean_SweetGirl">Sweet Girl (甜美女孩)</option>
        <option value="Korean_CalmLady">Calm Lady (冷靜女士)</option>
        <option value="Korean_GentleWoman">Gentle Woman (溫柔女性)</option>
        <option value="Korean_WiseTeacher">Wise Teacher (智慧老師)</option>
    </optgroup>
    <optgroup label="Portuguese (葡萄牙文)">
        <option value="Portuguese_SereneWoman">Serene Woman (寧靜女性)</option>
        <option value="Portuguese_Narrator">Narrator (旁白)</option>
        <option value="Portuguese_ConfidentWoman">Confident Woman (自信女性)</option>
        <option value="Portuguese_Godfather">Godfather (教父)</option>
    </optgroup>
    <optgroup label="Spanish (西班牙文)">
        <option value="Spanish_SereneWoman">Serene Woman (寧靜女性)</option>
        <option value="Spanish_Narrator">Narrator (旁白)</option>
        <option value="Spanish_ConfidentWoman">Confident Woman (自信女性)</option>
    </optgroup>
    <optgroup label="Others (其他)">
        <option value="French_MaleNarrator">French Male Narrator (法語男旁白)</option>
        <option value="French_FemaleAnchor">French Female Anchor (法語女主播)</option>
        <option value="Italian_Narrator">Italian Narrator (義大利語旁白)</option>
        <option value="German_FriendlyMan">German Friendly Man (德語友善男聲)</option>
        <option value="Russian_ReliableMan">Russian Reliable Man (俄語可靠男聲)</option>
        <option value="Arabic_CalmWoman">Arabic Calm Woman (阿拉伯語冷靜女性)</option>
        <option value="Thai_female_1_sample1">Thai Confident Woman (泰語自信女性)</option>
        <option value="Indonesian_SweetGirl">Indonesian Sweet Girl (印尼語甜美女孩)</option>
        <option value="Vietnamese_kindhearted_girl">Vietnamese Kind-hearted Girl (越南語善良女孩)</option>
    </optgroup>
    <option value="custom">自訂 (手動輸入...)</option>
`;

// ─── Audio Utility Functions ────────────────────────────────────────────────────

export function normalizeAudioBuffer(buffer) {
    let sumSq = 0;
    let sampleCount = 0;
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const data = buffer.getChannelData(ch);
        for (let i = 0; i < data.length; i++) {
            sumSq += data[i] * data[i];
        }
        sampleCount += data.length;
    }
    const rms = Math.sqrt(sumSq / sampleCount);
    if (rms < 1e-6) return buffer;

    const targetRms = 0.08;
    const gain = Math.min(targetRms / rms, 10);

    const newBuffer = new AudioBuffer({
        numberOfChannels: buffer.numberOfChannels,
        length: buffer.length,
        sampleRate: buffer.sampleRate
    });
    for (let ch = 0; ch < buffer.numberOfChannels; ch++) {
        const src = buffer.getChannelData(ch);
        const dst = newBuffer.getChannelData(ch);
        for (let i = 0; i < src.length; i++) {
            dst[i] = Math.max(-1, Math.min(1, src[i] * gain));
        }
    }
    return newBuffer;
}

async function mergeAudioBlobs(blobs, gapSeconds = 0, normalize = true) {
    const audioCtx = new AudioContext();
    let buffers = await Promise.all(
        blobs.map(blob => blob.arrayBuffer().then(ab => audioCtx.decodeAudioData(ab)))
    );

    if (normalize) {
        buffers = buffers.map(buf => normalizeAudioBuffer(buf));
    }

    const gapSamples = gapSeconds > 0 ? Math.floor(gapSeconds * audioCtx.sampleRate) : 0;
    const totalLength = buffers.reduce((sum, buf) => sum + buf.length + gapSamples, 0) - gapSamples;
    const numChannels = buffers[0].numberOfChannels;
    const sampleRate = buffers[0].sampleRate;

    const outputBuffer = audioCtx.createBuffer(numChannels, totalLength, sampleRate);

    let offset = 0;
    for (let i = 0; i < buffers.length; i++) {
        const buf = buffers[i];
        for (let ch = 0; ch < numChannels; ch++) {
            outputBuffer.copyToChannel(buf.getChannelData(ch), ch, offset);
        }
        offset += buf.length + (i < buffers.length - 1 ? gapSamples : 0);
    }

    await audioCtx.close();
    return { blob: audioBufferToWav(outputBuffer), buffers };
}

// ─── SRT Subtitle Helpers ───────────────────────────────────────────────────────

function formatSrtTime(seconds) {
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = Math.floor(seconds % 60);
    const ms = Math.floor((seconds % 1) * 1000);
    return `${hrs.toString().padStart(2, '0')}:${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')},${ms.toString().padStart(3, '0')}`;
}

function generateSrtContent(buffers, dialogs, gapSeconds) {
    let srt = '';
    let currentTime = 0;
    for (let i = 0; i < buffers.length; i++) {
        const duration = buffers[i].duration;
        const startTime = currentTime;
        const endTime = currentTime + duration;
        srt += `${i + 1}\n`;
        srt += `${formatSrtTime(startTime)} --> ${formatSrtTime(endTime)}\n`;
        srt += `${dialogs[i].text}\n\n`;
        currentTime = endTime + gapSeconds;
    }
    return srt;
}

// ─── Drag & Drop Handlers ───────────────────────────────────────────────────────

function handleDragStart(e) {
    draggedRow = e.target.closest('.dialog-row');
    if (!draggedRow) return;
    draggedRow.style.opacity = '0.5';
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/plain', '');
}

function handleDragOver(e) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    const row = e.target.closest('.dialog-row');
    if (row && row !== draggedRow) {
        row.style.borderColor = 'var(--dialog-accent)';
    }
}

function handleDrop(e) {
    e.preventDefault();
    const targetRow = e.target.closest('.dialog-row');
    if (targetRow && draggedRow && targetRow !== draggedRow) {
        const rows = [...document.querySelectorAll('.dialog-row')];
        const draggedIdx = rows.indexOf(draggedRow);
        const targetIdx = rows.indexOf(targetRow);

        if (draggedIdx < targetIdx) {
            targetRow.after(draggedRow);
        } else {
            targetRow.before(draggedRow);
        }

        dialogSyncDataFromTable();
        dialogRenderTable();
    }
    targetRow.style.borderColor = 'var(--border-color)';
}

function handleDragEnd(e) {
    if (draggedRow) {
        draggedRow.style.opacity = '1';
        draggedRow = null;
    }
    document.querySelectorAll('.dialog-row').forEach(r => r.style.borderColor = 'var(--border-color)');
}

// ─── Internal Functions ─────────────────────────────────────────────────────────

function updateDialogStatus() {
    const jsonStr = document.getElementById('dialog-input').value.trim();
    const statusEl = document.getElementById('dialog-status');

    if (!jsonStr) {
        statusEl.textContent = '請輸入 JSON 對話內容';
        statusEl.style.color = 'var(--text-secondary)';
        return;
    }

    try {
        const data = JSON.parse(jsonStr);
        if (!Array.isArray(data)) {
            statusEl.textContent = '❌ 格式錯誤：需為陣列格式';
            statusEl.style.color = '#ff6b6b';
            return;
        }
        if (data.length === 0) {
            statusEl.textContent = '❌ JSON 內容為空';
            statusEl.style.color = '#ff6b6b';
            return;
        }

        for (const item of data) {
            if (!item.speaker || !item.text) {
                statusEl.textContent = '❌ 格式錯誤：每項需含 speaker 和 text';
                statusEl.style.color = '#ff6b6b';
                return;
            }
        }

        const speakers = [...new Set(data.map(item => item.speaker))];
        const totalChars = data.reduce((sum, item) => sum + item.text.length, 0);
        statusEl.textContent = `✓ 預覽：${data.length} 段對話 | ${speakers.length} 位角色 (${speakers.join(', ')}) | ${totalChars} 字`;
        statusEl.style.color = 'var(--dialog-accent)';

    } catch (e) {
        statusEl.textContent = `❌ JSON 解析錯誤：${e.message}`;
        statusEl.style.color = '#ff6b6b';
    }
}

function dialogRenderVoiceMapping() {
    const container = document.getElementById('dialog-voice-mapping-container');
    container.innerHTML = dialogParsedData.speakers.map(sp => `
        <div style="padding: 8px 10px; background: var(--card-bg); border-radius: 6px;">
            <div style="display: flex; align-items: center; gap: 8px;">
                <label style="font-weight: 500; color: var(--dialog-accent); min-width: 80px;">${sp}</label>
                <select id="dialog-voice-${sp}" style="min-width: 150px; background: var(--input-bg); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; padding: 6px 8px; font-size: 13px;">
                    ${dialogVoiceOptions}
                </select>
                <input type="text" id="dialog-custom-voice-${sp}" placeholder="請輸入或選擇 Voice ID..." list="datalist-dialog-custom-voice-${sp}" style="display:none; flex:1; min-width:120px; background: var(--input-bg); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; padding: 6px 8px; font-size: 13px; outline: none;">
                <datalist id="datalist-dialog-custom-voice-${sp}"></datalist>
                <button class="dialog-preview-btn" data-speaker="${sp}" style="padding:5px 10px; background:var(--dialog-gradient); border:none; color:#fff; border-radius:5px; cursor:pointer; font-size:11px; white-space:nowrap;">試聽</button>
            </div>
            <audio id="dialog-preview-audio-${sp}" controls style="display:none; margin-top:6px; width:100%; height:28px;"></audio>
        </div>
    `).join('');

    // Set default values and bind events
    dialogParsedData.speakers.forEach(sp => {
        const sel = document.getElementById(`dialog-voice-${sp}`);
        const customInput = document.getElementById(`dialog-custom-voice-${sp}`);
        if (sp.toLowerCase().includes('aoede') || sp.toLowerCase().includes('female') || sp.toLowerCase().includes('f')) {
            sel.value = 'Cantonese_CuteGirl';
            dialogSpeakerMap[sp] = 'Cantonese_CuteGirl';
        } else if (sp.toLowerCase().includes('puck') || sp.toLowerCase().includes('male') || sp.toLowerCase().includes('m')) {
            sel.value = 'Cantonese_ProfessionalHost（M)';
            dialogSpeakerMap[sp] = 'Cantonese_ProfessionalHost（M)';
        } else {
            sel.value = 'Cantonese_CuteGirl';
            dialogSpeakerMap[sp] = 'Cantonese_CuteGirl';
        }
        sel.addEventListener('change', (e) => {
            if (e.target.value === 'custom') {
                customInput.style.display = 'block';
                customInput.focus();
                dialogSpeakerMap[sp] = 'custom';
                if (state.vmAllVoices.voice_cloning.length === 0 && state.vmAllVoices.voice_generation.length === 0 && state.vmAllVoices.system_voice.length === 0) {
                    window.vmFetchVoices && window.vmFetchVoices();
                }
            } else {
                customInput.style.display = 'none';
                dialogSpeakerMap[sp] = e.target.value;
            }
        });
        customInput.addEventListener('input', (e) => {
            dialogSpeakerMap[sp] = e.target.value.trim() || 'custom';
        });
    });

    // Bind preview buttons
    container.querySelectorAll('.dialog-preview-btn').forEach(btn => {
        btn.addEventListener('click', async () => {
            const sp = btn.dataset.speaker;

            const sel = document.getElementById(`dialog-voice-${sp}`);
            let voiceId = sel.value;
            if (voiceId === 'custom') {
                const customInput = document.getElementById(`dialog-custom-voice-${sp}`);
                voiceId = customInput ? customInput.value.trim() : '';
            }
            if (!voiceId || voiceId === 'custom') { alert('請先選擇或輸入 Voice ID'); return; }

            const model = document.getElementById('dialog-model').value;

            const languageBoost = document.getElementById('dialog-language-boost').value;
            const previewText = getPreviewText(languageBoost);

            btn.disabled = true;
            btn.textContent = '載入中...';

            try {
                const payload = ttsBuildOfficialPayload({
                    model,
                    text: previewText,
                    voiceId,
                    speed: 1,
                    vol: 1,
                    audioFormat: 'mp3',
                    languageBoost,
                });
                const result = await callMinimax({
                    officialPath: '/t2a_v2',
                    body: payload,
                    transformBody: ttsTransformForProvider,
                });
                const { blob } = await ttsResolveAudio(result, 'mp3');
                const audioEl = document.getElementById(`dialog-preview-audio-${sp}`);
                if (audioEl.src) URL.revokeObjectURL(audioEl.src);
                audioEl.src = URL.createObjectURL(blob);
                audioEl.style.display = 'block';
                audioEl.play();
            } catch (e) {
                alert('試聽失敗：' + e.message);
            } finally {
                btn.disabled = false;
                btn.textContent = '試聽';
            }
        });
    });

    // Populate datalists with current voice data
    updateCustomVoiceDatalists();
}

function dialogRenderTable() {
    const container = document.getElementById('dialog-table-container');
    container.innerHTML = dialogParsedData.dialogs.map((item, idx) => `
        <div class="dialog-row" data-index="${idx}"style="display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; background: var(--input-bg); border-radius: 8px; border: 1px solid var(--border-color); transition: border-color 0.2s;">
            <div class="dialog-row-header" style="display: flex; align-items: center; gap: 8px;">
                <div class="drag-handle" draggable="true" data-index="${idx}"style="color: var(--text-secondary); font-size: 18px; cursor: grab; padding: 2px 6px; border-radius: 4px; background: rgba(255,255,255,0.05);"title="拖曳排序">≡</div>
                <div style="color: var(--dialog-accent); font-weight: 600; min-width: 35px; font-size: 13px;">#${idx + 1}</div>
                <select class="dialog-row-speaker" data-index="${idx}"style="min-width: 90px; background: var(--card-bg); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; padding: 6px 8px; font-size: 13px;">
                    ${dialogParsedData.speakers.map(sp => `<option value="${sp}" ${sp === item.speaker ? 'selected' : ''}>${sp}</option>`).join('')}
                    <option value="__new__">+ 新角色</option>
                </select>
                <button class="dialog-row-generate" data-index="${idx}" data-state="ready" title="生成" style="background: var(--dialog-gradient); border: none; color: white; cursor: pointer; padding: 4px 8px; font-size: 14px; border-radius: 4px; margin-left: 8px; display: flex; align-items: center; justify-content: center; min-width: 28px;"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>
                <button class="dialog-row-delete" data-index="${idx}" style="background: transparent; border: none; color: #ff6b6b; cursor: pointer; padding: 4px 8px; font-size: 14px; margin-left: auto;">✕</button>
            </div>
            <input type="text" class="dialog-row-text" data-index="${idx}" value="${item.text.replace(/"/g, '&quot;')}"style="width: 100%; background: var(--card-bg); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; padding: 10px; font-size: 13px;">
            <!-- Audio result row (shown after generation) -->
            <div class="dialog-row-audio" data-index="${idx}" style="display: none; margin-top: 8px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <audio id="dialog-audio-${idx}" controls style="flex: 1; height: 32px;"></audio>
                    <a id="dialog-download-${idx}" href="#" download style="color: var(--dialog-accent); font-size: 13px;">下載</a>
                </div>
            </div>
        </div>
    `).join('') + `
        <button id="dialog-add-bottom-btn" class="tool-btn" onclick="dialogAddRow()" style="width: 100%; margin-top: 8px; font-size: 13px;">+ 新增對話</button>
    `;

    // Bind drag events only on drag-handle
    container.querySelectorAll('.drag-handle').forEach(handle => {
        handle.addEventListener('dragstart', handleDragStart);
        handle.addEventListener('dragend', handleDragEnd);
    });
    container.querySelectorAll('.dialog-row').forEach(row => {
        row.addEventListener('dragover', handleDragOver);
        row.addEventListener('drop', handleDrop);
    });

    container.querySelectorAll('.dialog-row-speaker').forEach(sel => {
        sel.addEventListener('change', (e) => {
            const idx = parseInt(e.target.dataset.index);
            if (e.target.value === '__new__') {
                const newName = prompt('輸入新角色名稱：');
                if (newName && newName.trim()) {
                    const sp = newName.trim();
                    if (!dialogParsedData.speakers.includes(sp)) {
                        dialogParsedData.speakers.push(sp);
                        dialogParsedData.dialogs[idx].speaker = sp;
                        dialogRenderVoiceMapping();
                        dialogRenderTable();
                    } else {
                        e.target.value = sp;
                        dialogParsedData.dialogs[idx].speaker = sp;
                    }
                } else {
                    e.target.value = dialogParsedData.dialogs[idx].speaker;
                }
            } else {
                dialogParsedData.dialogs[idx].speaker = e.target.value;
                updateDialogTableStatus();
            }
        });
    });

    container.querySelectorAll('.dialog-row-text').forEach(inp => {
        inp.addEventListener('input', (e) => {
            const idx = parseInt(e.target.dataset.index);
            dialogParsedData.dialogs[idx].text = e.target.value;
            updateDialogTableStatus();
        });
    });

    container.querySelectorAll('.dialog-row-delete').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.target.dataset.index);
            dialogDeleteRow(idx);
        });
    });

    container.querySelectorAll('.dialog-row-generate').forEach(btn => {
        btn.addEventListener('click', (e) => {
            const idx = parseInt(e.currentTarget.dataset.index);
            dialogGenerateRow(idx);
        });
    });

    // Update status for table mode
    updateDialogTableStatus();
}

function updateDialogTableStatus() {
    if (!dialogParsedData) return;
    const statusEl = document.getElementById('dialog-status');
    const speakers = [...new Set(dialogParsedData.dialogs.map(item => item.speaker))];
    const totalChars = dialogParsedData.dialogs.reduce((sum, item) => sum + item.text.length, 0);
    statusEl.textContent = `✓ ${dialogParsedData.dialogs.length} 段對話 | ${speakers.length} 位角色 (${speakers.join(', ')}) | ${totalChars} 字`;
    statusEl.style.color = 'var(--dialog-accent)';
}

async function dialogGenerateRow(idx) {
    if (!dialogParsedData || !dialogParsedData.dialogs[idx]) {
        alert('無效的對話索引');
        return;
    }

    // Sync speaker map
    dialogParsedData.speakers.forEach(sp => {
        const sel = document.getElementById(`dialog-voice-${sp}`);
        const customInput = document.getElementById(`dialog-custom-voice-${sp}`);
        if (sel) {
            if (sel.value === 'custom') {
                const customVal = customInput ? customInput.value.trim() : '';
                dialogSpeakerMap[sp] = customVal || 'custom';
            } else {
                dialogSpeakerMap[sp] = sel.value;
            }
        }
    });

    const { speaker, text } = dialogParsedData.dialogs[idx];
    const voiceId = dialogSpeakerMap[speaker];
    if (!voiceId || voiceId === 'custom') {
        alert(`請為角色「${speaker}」選擇有效音色`);
        return;
    }

    const btn = document.querySelector(`.dialog-row-generate[data-index="${idx}"]`);
    const row = document.querySelector(`.dialog-row[data-index="${idx}"]`);
    const audioRow = row.querySelector('.dialog-row-audio');
    const audioEl = document.getElementById(`dialog-audio-${idx}`);
    const downloadEl = document.getElementById(`dialog-download-${idx}`);

    btn.disabled = true;
    btn.dataset.state = 'loading';
    btn.innerHTML = '<svg class="spinner-icon" viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="animation: spin 1s linear infinite;"><path d="M12 4V2C6.48 2 2 6.48 2 12s4.48 10 10 10v-2c-4.42 0-8-3.58-8-8s3.58-8 8-8z"/></svg>';
    btn.title = '生成中...';

    const model = document.getElementById('dialog-model').value;
    const speed = parseFloat(document.getElementById('dialog-speed').value);
    const languageBoost = document.getElementById('dialog-language-boost').value;
    const outputFormat = document.getElementById('dialog-format').value;

    try {
        const payload = ttsBuildOfficialPayload({
            model,
            text,
            voiceId,
            speed,
            vol: 1,
            audioFormat: 'mp3',
            languageBoost,
        });
        const result = await callMinimax({
            officialPath: '/t2a_v2',
            body: payload,
            transformBody: ttsTransformForProvider,
        });
        const { blob: mp3Blob } = await ttsResolveAudio(result, 'mp3');

        // Convert to WAV if needed
        let outputBlob = mp3Blob;
        if (outputFormat === 'wav') {
            try {
                const audioCtx = new AudioContext();
                const arrayBuffer = await mp3Blob.arrayBuffer();
                const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
                outputBlob = audioBufferToWav(audioBuffer);
                await audioCtx.close();
            } catch (e) {
                console.warn('WAV conversion failed, keeping MP3:', e);
            }
        }

        dialogGeneratedAudios[idx] = outputBlob;

        // Show audio row
        const url = URL.createObjectURL(outputBlob);
        audioEl.src = url;
        downloadEl.href = url;
        downloadEl.download = `dialog_${idx + 1}_${speaker}.${outputFormat}`;
        audioRow.style.display = 'block';

        // Save to history
        await historySave('dialog', `${speaker}: ${text.substring(0, 30)}...`, outputBlob, `dialog_${idx + 1}_${speaker}.${outputFormat}`);

        btn.dataset.state = 'generated';
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>';
        btn.title = '重新生成';
        btn.disabled = false;

        // Show merge result section if any audio exists
        if (Object.keys(dialogGeneratedAudios).length > 0) {
            document.getElementById('dialog-merge-result').style.display = 'block';
        }

    } catch (e) {
        alert('生成失敗：' + e.message);
        btn.dataset.state = 'ready';
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
        btn.title = '生成';
        btn.disabled = false;
    }
}

function dialogDeleteRow(idx) {
    if (dialogParsedData.dialogs.length <= 1) {
        alert('至少保留一行');
        return;
    }
    dialogDeletedItem = {
        item: { ...dialogParsedData.dialogs[idx] },
        index: idx
    };
    dialogParsedData.dialogs.splice(idx, 1);
    dialogRenderTable();
    document.getElementById('dialog-undo-bar').style.display = 'block';
    setTimeout(() => {
        if (dialogDeletedItem) {
            document.getElementById('dialog-undo-bar').style.display = 'none';
            dialogDeletedItem = null;
        }
    }, 5000);
}

function dialogSyncDataFromTable() {
    const rows = [...document.querySelectorAll('.dialog-row')];
    const newData = rows.map(row => {
        const idx = parseInt(row.dataset.index);
        return dialogParsedData.dialogs[idx];
    });
    dialogParsedData.dialogs = newData;
}

// ─── Window-attached Functions ──────────────────────────────────────────────────

window.dialogFormatJson = function() {
    const textarea = document.getElementById('dialog-input');
    const jsonStr = textarea.value.trim();
    if (!jsonStr) return;
    try {
        const data = JSON.parse(jsonStr);
        textarea.value = JSON.stringify(data, null, 2);
    } catch (e) {}
};

window.dialogLoadSample = function() {
    const sampleData = [
        { "speaker": "aoede", "text": "(humming) 大家好，歡迎收聽『科學快報』Podcast 節目！我係小科。" },
        { "speaker": "puck", "text": "我係大明。今日係2 0 2 6年4月18日，我哋要傾一個非常跨界嘅話題——當冷冰冰嘅算法遇到深奧嘅哲學，會擦出點樣嘅火花呢？" },
        { "speaker": "aoede", "text": "冇錯，大家可能都聽過 Google 招募頂級工程師，但你聽過佢哋最近喺度招聘『全職哲學家』嗎？" },
        { "speaker": "puck", "text": "(chuckle) 哈哈，聽落好似有啲唔務正業係咪？但其實呢個係為咗解決一個目前連最強嘅人工智能都搞唔掂嘅難題：AI 嘅倫理泛化問題。" },
        { "speaker": "aoede", "text": "(gasps) 哎，大明，呢個『倫理泛化』聽落好高級喎，可唔可以用簡單啲嘅方式解釋下？" },
        { "speaker": "puck", "text": "冇問題。(inhale) 想像一下，你教一個三歲嘅小朋友『絕對唔可以講大話』。結果呢，你為咗幫好朋友準備驚喜生日派對，個小朋友竟然直接走去話畀嗰個朋友知：『喂，我哋正喺度偷偷地為你準備派對呀，因為媽咪話唔可以講大話！』" },
        { "speaker": "aoede", "text": "(laughs) 喔！我明喇！呢啲就係所謂嘅『死腦筋』，雖然遵守咗規則，但完全領略唔到背後嘅意圖同情境。" },
        { "speaker": "puck", "text": "太啱喇！AI 而家就面臨緊呢種尷尬。(sighs) 佢可以背晒所有嘅法律同規則，但佢唔識咩叫『人情世故』，亦都唔明喺複雜嘅道德困境入面應該點樣攞位。單靠增加算力，即係提高電腦嘅計算速度，係無法令 AI 學識『智慧』㗎。" },
        { "speaker": "aoede", "text": "所以，呢個時候就需要哲學家出馬喇？" },
        { "speaker": "puck", "text": "係呀，哲學家擅長邏輯思辨，佢哋可以幫助 AI 團隊從底層設計一套更靈活、更符合人類價值觀嘅『思維框架』，而唔單止係夾硬嚟嘅指令。" },
        { "speaker": "aoede", "text": "(clear-throat) 接下來到咗我哋嘅『科學小詞典』環節！今日我哋要拆解兩個核心詞彙。第一個係大明頭先提到嘅——大語言模型。" },
        { "speaker": "puck", "text": "(emm) 大語言模型，就好似一個超級博學嘅圖書館管理員。佢讀過人類歷史上幾乎所有嘅書，所以佢知道點樣根據你嘅上半句，接出最合理嘅下半句。但佢本質上係做緊文字接龍，未必真係『理解』呢啲說話背後嘅情感重量。" },
        { "speaker": "aoede", "text": "原來係咁。咁第二個詞呢？——AI 倫理。" },
        { "speaker": "puck", "text": "AI 倫理，簡單嚟講就係畀機器人嘅『道德準則』。譬如無人駕駛汽車喺緊急避險嗰陣，應該點樣選擇保護目標？呢啲冇標準答案，需要我哋去思考點樣將人類嘅價值觀變成機器明得大嘅 Code。" },
        { "speaker": "aoede", "text": "聽完大明嘅解釋，我突然覺得哲學家喺呢個數字時代真係好 Cool！佢哋唔係喺啲舊書堆入面翻書，而係幫我哋定義未來嘅規則。" },
        { "speaker": "puck", "text": "冇錯，技術決定咗我哋可以行得幾快，而哲學決定咗我哋行去邊度。" },
        { "speaker": "aoede", "text": "多謝收聽今日嘅科學快報。如果你對 AI 嘅發展有咩睇法，歡迎同身邊嘅朋友一齊討論下喔！" },
        { "speaker": "puck", "text": "我哋下期節目再見！" },
        { "speaker": "aoede", "text": "拜拜！ (applause)" }
    ];
    document.getElementById('dialog-input').value = JSON.stringify(sampleData, null, 2);
};

window.dialogCopyPrompt = function() {
    const prompt = `請生成一段 Podcast 或對話形式的 JSON 內容，格式如下：

\`\`\`json
[
  { "speaker": "角色名稱1", "text": "對話內容1" },
  { "speaker": "角色名稱2", "text": "對話內容2" },
  ...
]
\`\`\`

要求：
1. **speaker**: 使用英文簡短名稱（如 aoede, puck, host, guest 等）
2. **text**: 自然流暢的對話內容，可包含語氣詞標記：
   - (laughs), (chuckle), (coughs), (clear-throat), (groans), (breath), (pant), (inhale), (exhale), (gasps), (sniffs), (sighs), (snorts), (burps), (lip-smacking), (humming), (hissing), (emm), (whistles), (sneezes), (crying), (applause)
3. 對話長度建議 10-30 行，內容連貫有邏輯
4. 可使用粵語、中文或英文撰寫

範例：
\`\`\`json
[
  { "speaker": "aoede", "text": "大家好，歡迎收聽今日節目！" },
  { "speaker": "puck", "text": "(chuckle) 今日要同大家講一個好有趣嘅題目。" }
]
\`\`\`

請根據以下主題生成對話 JSON：
[在此填入你的主題]`;

    navigator.clipboard.writeText(prompt).then(() => {
        alert('提示詞已複製到剪貼板！\n可貼上到 ChatGPT、Claude 等 LLM 使用。');
    }).catch(err => {
        const textarea = document.createElement('textarea');
        textarea.value = prompt;
        textarea.style.position = 'fixed';
        textarea.style.opacity = '0';
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
        alert('提示詞已複製到剪貼板！');
    });
};

window.dialogCantoneseConvert = async function() {
    const textarea = document.getElementById('dialog-input');
    const jsonStr = textarea.value.trim();
    const statusEl = document.getElementById('dialog-status');
    const btn = document.getElementById('dialog-cantonese-btn');

    if (!jsonStr) {
        statusEl.textContent = '請先輸入 JSON 對話內容';
        statusEl.style.color = '#ff6b6b';
        return;
    }

    let data;
    try {
        data = JSON.parse(jsonStr);
        if (!Array.isArray(data) || data.length === 0) throw new Error('JSON 需為非空陣列');
        for (const item of data) {
            if (!item.speaker || !item.text) throw new Error('每項需含 speaker 和 text');
        }
    } catch (e) {
        statusEl.textContent = 'JSON 格式錯誤：' + e.message;
        statusEl.style.color = '#ff6b6b';
        return;
    }

    btn.disabled = true;
    const originalText = btn.textContent;
    const modelEl = document.getElementById('cantonese-model-select');
    const model = (modelEl && modelEl.value) || localStorage.getItem('minimax_cantonese_model') || 'qwen3.5-flash';
    const systemMsg = getSystemPrompt();

    try {
        for (let i = 0; i < data.length; i++) {
            btn.textContent = `轉換中 (${i + 1}/${data.length})...`;
            statusEl.textContent = `粵語轉換：${data[i].speaker} - "${data[i].text.substring(0, 30)}..."`;
            statusEl.style.color = 'var(--dialog-accent)';

            let output = await callChatCompletion(model, [
                { role: 'system', content: systemMsg },
                { role: 'user', content: `請將以下文字轉換為粵語口語：\n\n${data[i].text}` },
            ]);
            output = output.trim().replace(/^(轉換結果|粵語版本|以下係)[：:]\s*/i, '');
            data[i].text = output;
        }

        textarea.value = JSON.stringify(data, null, 2);
        statusEl.textContent = `✓ 粵語轉換完成！共 ${data.length} 段對話`;
        statusEl.style.color = 'var(--dialog-accent)';
    } catch (e) {
        statusEl.textContent = '粵語轉換失敗：' + e.message;
        statusEl.style.color = '#ff6b6b';
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
};

window.dialogTableCantoneseConvert = async function() {
    if (!dialogParsedData || !dialogParsedData.dialogs.length) {
        alert('請先解析 JSON');
        return;
    }

    const btn = document.getElementById('dialog-table-cantonese-btn');
    const statusEl = document.getElementById('dialog-status');
    btn.disabled = true;
    const originalText = btn.textContent;
    const modelEl = document.getElementById('cantonese-model-select');
    const model = (modelEl && modelEl.value) || localStorage.getItem('minimax_cantonese_model') || 'qwen3.5-flash';
    const systemMsg = getSystemPrompt();

    try {
        for (let i = 0; i < dialogParsedData.dialogs.length; i++) {
            btn.textContent = `轉換中 (${i + 1}/${dialogParsedData.dialogs.length})...`;
            statusEl.textContent = `粵語轉換：${dialogParsedData.dialogs[i].speaker} - "${dialogParsedData.dialogs[i].text.substring(0, 30)}..."`;
            statusEl.style.color = 'var(--dialog-accent)';

            let output = await callChatCompletion(model, [
                { role: 'system', content: systemMsg },
                { role: 'user', content: `請將以下文字轉換為粵語口語：\n\n${dialogParsedData.dialogs[i].text}` },
            ]);
            output = output.trim().replace(/^(轉換結果|粵語版本|以下係)[：:]\s*/i, '');
            dialogParsedData.dialogs[i].text = output;
        }

        // Sync back to textarea and re-render table
        document.getElementById('dialog-input').value = JSON.stringify(dialogParsedData.dialogs, null, 2);
        dialogRenderTable();
        statusEl.textContent = `✓ 粵語轉換完成！共 ${dialogParsedData.dialogs.length} 段對話`;
        statusEl.style.color = 'var(--dialog-accent)';
    } catch (e) {
        statusEl.textContent = '粵語轉換失敗：' + e.message;
        statusEl.style.color = '#ff6b6b';
    } finally {
        btn.disabled = false;
        btn.textContent = originalText;
    }
};

window.dialogParseJson = function() {
    const jsonStr = document.getElementById('dialog-input').value.trim();
    const statusEl = document.getElementById('dialog-status');

    if (!jsonStr) {
        statusEl.textContent = '請輸入 JSON 內容';
        statusEl.style.color = '#ff6b6b';
        return;
    }

    try {
        const data = JSON.parse(jsonStr);
        if (!Array.isArray(data)) throw new Error('JSON 需為陣列格式');
        if (data.length === 0) throw new Error('JSON 內容為空');

        for (const item of data) {
            if (!item.speaker || !item.text) throw new Error('每個項目需包含 speaker 和 text');
        }

        const speakers = [...new Set(data.map(item => item.speaker))];
        dialogParsedData = { dialogs: data, speakers };
        dialogSpeakerMap = {};

        speakers.forEach(sp => {
            if (sp.toLowerCase().includes('aoede') || sp.toLowerCase().includes('female') || sp.toLowerCase().includes('f')) {
                dialogSpeakerMap[sp] = 'Cantonese_CuteGirl';
            } else if (sp.toLowerCase().includes('puck') || sp.toLowerCase().includes('male') || sp.toLowerCase().includes('m')) {
                dialogSpeakerMap[sp] = 'Cantonese_ProfessionalHost（M)';
            } else {
                dialogSpeakerMap[sp] = 'Cantonese_CuteGirl';
            }
        });

        // Switch to table editing mode
        document.getElementById('dialog-input-section').style.display = 'none';
        document.getElementById('dialog-table-section').style.display = 'block';
        document.getElementById('dialog-undo-bar').style.display = 'none';
        document.getElementById('dialog-merge-result').style.display = 'none';
        dialogDeletedItem = null;
        dialogGeneratedAudios = {};
        dialogRenderVoiceMapping();
        dialogRenderTable();

        statusEl.textContent = `解析成功！共 ${data.length} 段對話，${speakers.length} 位角色`;
        statusEl.style.color = 'var(--dialog-accent)';

    } catch (e) {
        statusEl.textContent = '解析失敗：' + e.message;
        statusEl.style.color = '#ff6b6b';
        dialogParsedData = null;
    }
};

window.dialogBackToJson = function() {
    if (!dialogParsedData) {
        alert('請先解析 JSON');
        return;
    }
    const json = JSON.stringify(dialogParsedData.dialogs, null, 2);
    document.getElementById('dialog-input').value = json;
    document.getElementById('dialog-table-section').style.display = 'none';
    document.getElementById('dialog-input-section').style.display = 'flex';
};

window.dialogAddRow = function() {
    if (!dialogParsedData) return;
    const defaultSpeaker = dialogParsedData.speakers[0] || 'speaker';
    dialogParsedData.dialogs.push({ speaker: defaultSpeaker, text: '' });
    dialogRenderTable();
};

window.dialogUndoDelete = function() {
    if (!dialogDeletedItem) return;
    dialogParsedData.dialogs.splice(dialogDeletedItem.index, 0, dialogDeletedItem.item);
    dialogDeletedItem = null;
    document.getElementById('dialog-undo-bar').style.display = 'none';
    dialogRenderTable();
};

window.dialogMergeAndDownload = async function() {
    if (Object.keys(dialogGeneratedAudios).length === 0) {
        alert('沒有已生成的音檔');
        return;
    }

    const btn = document.getElementById('dialog-merge-btn');
    const srtBtn = document.getElementById('dialog-download-srt-btn');
    btn.disabled = true;
    btn.textContent = '合併中...';

    try {
        const blobs = dialogParsedData.dialogs.map((_, idx) => dialogGeneratedAudios[idx]).filter(b => b);
        const gap = parseFloat(document.getElementById('dialog-gap').value) || 0.5;

        const result = await mergeAudioBlobs(blobs, gap, document.getElementById('dialog-normalize').checked);
        const mergedBlob = result.blob;
        const buffers = result.buffers;

        // Generate SRT content
        dialogLastSrtContent = generateSrtContent(buffers, dialogParsedData.dialogs, gap);
        dialogLastBuffers = buffers;

        srtBtn.style.display = 'inline-block';

        const url = URL.createObjectURL(mergedBlob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `dialog_merged_${Date.now()}.wav`;
        a.click();
        URL.revokeObjectURL(url);

        const historyLabel = `對話合成 (${dialogParsedData.speakers.join(', ')})`;
        await historySave('dialog', historyLabel, mergedBlob, `dialog_merged_${Date.now()}.wav`);

        const srtBlob = new Blob([dialogLastSrtContent], { type: 'text/plain;charset=utf-8' });
        await historySave('dialog', `${historyLabel} 字幕`, srtBlob, `dialog_subtitles_${Date.now()}.srt`);

    } catch (e) {
        alert('合併失敗：' + e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '合併下載';
    }
};

window.dialogExportJson = function() {
    if (!dialogParsedData) {
        alert('請先解析 JSON');
        return;
    }
    const json = JSON.stringify(dialogParsedData.dialogs, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dialog_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
};

window.dialogDownloadSrt = function() {
    if (!dialogLastSrtContent) {
        alert('請先合併音檔');
        return;
    }
    const blob = new Blob([dialogLastSrtContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `dialog_subtitles_${Date.now()}.srt`;
    a.click();
    URL.revokeObjectURL(url);
};

// ─── Init ───────────────────────────────────────────────────────────────────────

export function init() {
    // 1. Paste auto-format listener on dialog-input
    document.getElementById('dialog-input').addEventListener('paste', () => {
        setTimeout(() => window.dialogFormatJson(), 10);
    });

    // 2. Real-time status update on dialog-input
    document.getElementById('dialog-input').addEventListener('input', updateDialogStatus);

    // 3. Main generate button click handler (dialog-btn)
    document.getElementById('dialog-btn').addEventListener('click', async () => {
        if (!dialogParsedData) {
            alert('請先解析 JSON');
            return;
        }

        // Sync dialogSpeakerMap from voice mapping selects
        dialogParsedData.speakers.forEach(sp => {
            const sel = document.getElementById(`dialog-voice-${sp}`);
            const customInput = document.getElementById(`dialog-custom-voice-${sp}`);
            if (sel) {
                if (sel.value === 'custom') {
                    const customVal = customInput ? customInput.value.trim() : '';
                    dialogSpeakerMap[sp] = customVal || 'custom';
                } else {
                    dialogSpeakerMap[sp] = sel.value;
                }
            }
        });

        // Validate voice IDs
        for (const [sp, voiceId] of Object.entries(dialogSpeakerMap)) {
            if (!voiceId || voiceId === 'custom') {
                alert(`請為角色「${sp}」選擇有效音色`);
                return;
            }
        }

        const genMode = document.getElementById('dialog-gen-mode').value;
        const btn = document.getElementById('dialog-btn');
        const spinner = document.getElementById('dialog-spinner');
        const btnText = document.getElementById('dialog-btn-text');
        const progressEl = document.getElementById('dialog-progress');
        const progressText = document.getElementById('dialog-progress-text');
        const progressCount = document.getElementById('dialog-progress-count');
        const progressBar = document.getElementById('dialog-progress-bar');
        const statusEl = document.getElementById('dialog-status');
        const resultEl = document.getElementById('dialog-result');

        const model = document.getElementById('dialog-model').value;

        btn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = '生成中...';
        progressEl.style.display = 'block';
        statusEl.textContent = '';

        const speed = parseFloat(document.getElementById('dialog-speed').value);
        const languageBoost = document.getElementById('dialog-language-boost').value;

        dialogGeneratedAudios = {};
        const audioBlobs = [];

        try {
            for (let i = 0; i < dialogParsedData.dialogs.length; i++) {
                const { speaker, text } = dialogParsedData.dialogs[i];
                const voiceId = dialogSpeakerMap[speaker];

                progressCount.textContent = `${i + 1} / ${dialogParsedData.dialogs.length}`;
                progressBar.style.width = `${((i + 1) / dialogParsedData.dialogs.length) * 100}%`;
                progressText.textContent = `生成：${speaker} - "${text.substring(0, 30)}${text.length > 30 ? '...' : ''}"`;

                const payload = ttsBuildOfficialPayload({
                    model,
                    text,
                    voiceId,
                    speed,
                    vol: 1,
                    audioFormat: 'mp3',
                    languageBoost,
                });
                const result = await callMinimax({
                    officialPath: '/t2a_v2',
                    body: payload,
                    transformBody: ttsTransformForProvider,
                });
                const { blob: mp3Blob } = await ttsResolveAudio(result, 'mp3');
                audioBlobs.push(mp3Blob);

                const outputFormat = document.getElementById('dialog-format').value;

                let outputBlob = mp3Blob;
                if (outputFormat === 'wav') {
                    try {
                        const audioCtx = new AudioContext();
                        const arrayBuffer = await mp3Blob.arrayBuffer();
                        const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
                        outputBlob = audioBufferToWav(audioBuffer);
                        await audioCtx.close();
                    } catch (e) {
                        console.warn('WAV conversion failed, keeping MP3:', e);
                    }
                }

                dialogGeneratedAudios[i] = outputBlob;

                // For separate mode, show audio immediately
                if (genMode === 'separate') {
                    const audioRow = document.querySelector(`.dialog-row-audio[data-index="${i}"]`);
                    if (audioRow) {
                        audioRow.style.display = 'block';
                        const audioEl = document.getElementById(`dialog-audio-${i}`);
                        const downloadEl = document.getElementById(`dialog-download-${i}`);
                        const url = URL.createObjectURL(outputBlob);
                        audioEl.src = url;
                        downloadEl.href = url;
                        downloadEl.download = `dialog_${i + 1}_${speaker}.${outputFormat}`;
                        await historySave('dialog', `${speaker}: ${text.substring(0, 30)}...`, outputBlob, `dialog_${i + 1}_${speaker}.${outputFormat}`);
                    }
                }
            }

            if (genMode === 'merge') {
                progressText.textContent = '合併音檔中...';

                const gap = parseFloat(document.getElementById('dialog-gap').value);

                const mergeResult = await mergeAudioBlobs(audioBlobs, gap, document.getElementById('dialog-normalize').checked);
                dialogAudioBlob = mergeResult.blob;

                // Generate SRT content
                dialogLastSrtContent = generateSrtContent(mergeResult.buffers, dialogParsedData.dialogs, gap);
                dialogLastBuffers = mergeResult.buffers;

                const url = URL.createObjectURL(dialogAudioBlob);
                const player = document.getElementById('dialog-player');
                if (player.src) URL.revokeObjectURL(player.src);
                player.src = url;

                const downloadLink = document.getElementById('dialog-download');
                downloadLink.href = url;
                downloadLink.download = `dialog_${Date.now()}.wav`;

                document.getElementById('dialog-srt-link').style.display = 'inline';

                document.getElementById('dialog-info').textContent = `共 ${dialogParsedData.dialogs.length} 段對話，間隔 ${gap} 秒`;

                resultEl.style.display = 'block';
                statusEl.textContent = '生成完成！已存入生成歷史';
                statusEl.style.color = 'var(--dialog-accent)';

                const historyLabel = `對話合成 (${dialogParsedData.speakers.join(', ')})`;
                await historySave('dialog', historyLabel, dialogAudioBlob, `dialog_${Date.now()}.wav`);

                const srtBlob = new Blob([dialogLastSrtContent], { type: 'text/plain;charset=utf-8' });
                await historySave('dialog', `${historyLabel} 字幕`, srtBlob, `dialog_subtitles_${Date.now()}.srt`);
            } else {
                progressText.textContent = '合併音檔中...';
                const gap = parseFloat(document.getElementById('dialog-gap').value) || 0.5;
                const mergeResult = await mergeAudioBlobs(audioBlobs, gap, document.getElementById('dialog-normalize').checked);
                dialogAudioBlob = mergeResult.blob;
                dialogLastSrtContent = generateSrtContent(mergeResult.buffers, dialogParsedData.dialogs, gap);
                dialogLastBuffers = mergeResult.buffers;

                document.getElementById('dialog-download-srt-btn').style.display = 'inline-block';
                resultEl.style.display = 'none';
                document.getElementById('dialog-merge-result').style.display = 'block';
                statusEl.textContent = '逐段生成完成！每段可獨立播放/下載';
                statusEl.style.color = 'var(--dialog-accent)';

                const historyLabel = `對話合成 (${dialogParsedData.speakers.join(', ')})`;
                await historySave('dialog', historyLabel, dialogAudioBlob, `dialog_merged_${Date.now()}.wav`);
                const srtBlob = new Blob([dialogLastSrtContent], { type: 'text/plain;charset=utf-8' });
                await historySave('dialog', `${historyLabel} 字幕`, srtBlob, `dialog_subtitles_${Date.now()}.srt`);
            }

        } catch (e) {
            statusEl.textContent = '生成失敗：' + e.message;
            statusEl.style.color = '#ff6b6b';
        } finally {
            btn.disabled = false;
            spinner.style.display = 'none';
            btnText.textContent = '生成完整對話';
        }
    });

    // 4. Generation mode toggle (dialog-gen-mode)
    document.getElementById('dialog-gen-mode').addEventListener('change', (e) => {
        const mergeSettings = document.getElementById('dialog-merge-settings');
        if (e.target.value === 'merge') {
            mergeSettings.style.display = 'block';
        } else {
            mergeSettings.style.display = 'none';
        }
    });

    // 5. Range sliders sync (dialog-speed, dialog-gap)
    ['dialog-speed', 'dialog-gap'].forEach(id => {
        const el = document.getElementById(id);
        const valEl = document.getElementById(id + '-val');
        if (el && valEl) {
            el.addEventListener('input', () => { valEl.textContent = el.value; });
            valEl.textContent = el.value;
        }
    });

    // 6. Normalize toggle (dialog-normalize)
    const dialogNormalize = document.getElementById('dialog-normalize');
    const dialogNormTrack = document.getElementById('dialog-normalize-track');
    const dialogNormThumb = document.getElementById('dialog-normalize-thumb');
    function updateNormalizeToggle() {
        const on = dialogNormalize.checked;
        dialogNormTrack.style.background = on ? 'var(--dialog-accent)' : '#555';
        dialogNormThumb.style.left = on ? '20px' : '2px';
    }
    dialogNormalize.addEventListener('change', updateNormalizeToggle);
    updateNormalizeToggle();

    // 7. All window.dialog* functions are already attached above

    // 8. Initial status
    updateDialogStatus();
}
