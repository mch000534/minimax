// subtitle.js — SRT Subtitle Dubbing Module for MiniMax AI Studio SPA
// Upload an SRT file, generate TTS per subtitle entry, and merge into a
// timeline-aligned WAV (each segment placed at its start timecode).

import {
    historySave,
    audioBufferToWav,
    callMinimax,
    ttsResolveAudio,
    ttsBuildOfficialPayload,
    ttsTransformForProvider,
} from './shared.js';
import { dialogVoiceOptions, normalizeAudioBuffer } from './dialog.js';

// ─── Module-scoped State ───────────────────────────────────────────────────────

let subtitleEntries = [];      // [{ start, end, text }] in seconds
let subtitleAudios = {};       // idx -> { blob, url, duration, format }
let subtitleBatchCancelled = false;
let subtitleBatchRunning = false;
let subtitleMergedUrl = null;

const SAMPLE_SRT = `1
00:00:00,000 --> 00:00:02,500
大家好，歡迎收聽 MiniMax Studio。

2
00:00:03,000 --> 00:00:05,500
呢個係字幕配音功能嘅示範。

3
00:00:07,000 --> 00:00:08,500
多謝收聽，再見！
`;

// ─── SRT Parsing ───────────────────────────────────────────────────────────────

function parseSrt(content) {
    const normalized = content.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n');
    const blocks = normalized.split(/\n[ \t]*\n/);
    const timeRe = /(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})\s*-->\s*(\d{1,2}):(\d{2}):(\d{2})[,.](\d{1,3})/;
    const toSec = (h, m, s, ms) => (+h) * 3600 + (+m) * 60 + (+s) + (+ms.padEnd(3, '0')) / 1000;
    const out = [];
    for (const block of blocks) {
        const lines = block.split('\n').filter(l => l.trim() !== '');
        const ti = lines.findIndex(l => timeRe.test(l));
        if (ti === -1) continue;
        const m = lines[ti].match(timeRe);
        const start = toSec(m[1], m[2], m[3], m[4]);
        const end = toSec(m[5], m[6], m[7], m[8]);
        const text = lines.slice(ti + 1).join('\n')
            .replace(/<[^>]+>/g, '')
            .replace(/\{[^}]*\}/g, '')
            .trim();
        if (!text || end <= start) continue;
        out.push({ start, end, text });
    }
    return out;
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${String(mins).padStart(2, '0')}:${secs.toFixed(3).padStart(6, '0')}`;
}

function escapeHtml(s) {
    return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ─── Load / Render ─────────────────────────────────────────────────────────────

function loadSrtContent(content, sourceLabel) {
    const entries = parseSrt(content);
    if (!entries.length) {
        alert('無法解析 SRT 內容，請確認格式正確（序號 + 時間碼 --> 時間碼 + 文字）');
        return;
    }
    clearAllAudios();
    subtitleEntries = entries;
    document.getElementById('subtitle-source-label').textContent = `${sourceLabel}｜共 ${entries.length} 段`;
    document.getElementById('subtitle-upload-section').style.display = 'none';
    document.getElementById('subtitle-table-section').style.display = 'block';
    document.getElementById('subtitle-merge-result').style.display = 'none';
    renderTable();
}

function clearAllAudios() {
    for (const a of Object.values(subtitleAudios)) {
        if (a.url) URL.revokeObjectURL(a.url);
    }
    subtitleAudios = {};
    if (subtitleMergedUrl) { URL.revokeObjectURL(subtitleMergedUrl); subtitleMergedUrl = null; }
}

function overflowWarning(idx) {
    const a = subtitleAudios[idx];
    if (!a) return '';
    const e = subtitleEntries[idx];
    const windowSec = e.end - e.start;
    const warnings = [];
    if (a.duration > windowSec + 0.05) {
        warnings.push(`超長 ${(a.duration - windowSec).toFixed(1)}s`);
    }
    const next = subtitleEntries[idx + 1];
    if (next && e.start + a.duration > next.start + 0.05) {
        warnings.push('蓋到下一段');
    }
    return warnings.join('、');
}

function renderTable() {
    const container = document.getElementById('subtitle-table-container');
    container.innerHTML = subtitleEntries.map((e, idx) => {
        const a = subtitleAudios[idx];
        const warn = overflowWarning(idx);
        return `
        <div class="subtitle-row" data-index="${idx}" style="display: flex; flex-direction: column; gap: 8px; padding: 10px 12px; background: var(--input-bg); border-radius: 8px; border: 1px solid ${warn ? 'rgba(255,165,0,0.5)' : 'var(--border-color)'};">
            <div style="display: flex; align-items: center; gap: 8px; flex-wrap: wrap;">
                <div style="color: var(--subtitle-accent); font-weight: 600; min-width: 35px; font-size: 13px;">#${idx + 1}</div>
                <div style="font-size: 12px; color: var(--text-secondary); font-family: monospace;">${formatTime(e.start)} → ${formatTime(e.end)}</div>
                <div style="font-size: 11px; color: var(--text-secondary);">時間窗 ${(e.end - e.start).toFixed(1)}s</div>
                <span class="subtitle-row-warn" data-index="${idx}" style="font-size: 11px; color: #ffa500;">${warn ? '⚠ ' + warn : ''}</span>
                <button class="subtitle-row-generate" data-index="${idx}" title="生成" style="background: var(--subtitle-gradient); border: none; color: white; cursor: pointer; padding: 4px 8px; font-size: 14px; border-radius: 4px; margin-left: auto; display: flex; align-items: center; justify-content: center; min-width: 28px;"><svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg></button>
            </div>
            <textarea class="subtitle-row-text" data-index="${idx}" rows="2" style="width: 100%; background: var(--card-bg); border: 1px solid var(--border-color); color: var(--text-main); border-radius: 6px; padding: 8px 10px; font-size: 13px; resize: vertical;">${escapeHtml(e.text)}</textarea>
            <div class="subtitle-row-audio" data-index="${idx}" style="display: ${a ? 'block' : 'none'}; margin-top: 4px;">
                <div style="display: flex; align-items: center; gap: 8px;">
                    <audio id="subtitle-audio-${idx}" controls src="${a ? a.url : ''}" style="flex: 1; height: 32px;"></audio>
                    <span id="subtitle-duration-${idx}" style="font-size: 11px; color: var(--text-secondary); white-space: nowrap;">${a ? a.duration.toFixed(2) + 's' : ''}</span>
                    <a id="subtitle-download-${idx}" href="${a ? a.url : '#'}" download="subtitle_${idx + 1}.${a ? a.format : 'mp3'}" style="color: var(--subtitle-accent); font-size: 13px;">下載</a>
                </div>
            </div>
        </div>`;
    }).join('');

    container.querySelectorAll('.subtitle-row-generate').forEach(btn => {
        btn.addEventListener('click', (e) => {
            generateRow(parseInt(e.currentTarget.dataset.index));
        });
    });
    container.querySelectorAll('.subtitle-row-text').forEach(inp => {
        inp.addEventListener('input', (e) => {
            const idx = parseInt(e.currentTarget.dataset.index);
            subtitleEntries[idx].text = e.currentTarget.value;
            // Text changed: discard stale audio so merge never uses outdated speech
            if (subtitleAudios[idx]) {
                URL.revokeObjectURL(subtitleAudios[idx].url);
                delete subtitleAudios[idx];
                const row = container.querySelector(`.subtitle-row[data-index="${idx}"]`);
                row.querySelector('.subtitle-row-audio').style.display = 'none';
                row.querySelector('.subtitle-row-warn').textContent = '';
                row.style.borderColor = 'var(--border-color)';
                updateMergeVisibility();
            }
        });
    });
    updateMergeVisibility();
}

function updateMergeVisibility() {
    const hasAny = Object.keys(subtitleAudios).length > 0;
    document.getElementById('subtitle-merge-result').style.display = hasAny ? 'block' : 'none';
}

// ─── Voice / Settings Helpers ──────────────────────────────────────────────────

function getSelectedVoice() {
    const sel = document.getElementById('subtitle-voice');
    if (sel.value === 'custom') {
        return document.getElementById('subtitle-custom-voice').value.trim();
    }
    return sel.value;
}

// ─── Generation ────────────────────────────────────────────────────────────────

async function generateRow(idx) {
    const entry = subtitleEntries[idx];
    if (!entry) return false;
    if (!entry.text.trim()) { alert(`第 ${idx + 1} 段沒有文字`); return false; }
    const voiceId = getSelectedVoice();
    if (!voiceId) { alert('請先選擇或輸入 Voice ID'); return false; }

    const btn = document.querySelector(`.subtitle-row-generate[data-index="${idx}"]`);
    const row = document.querySelector(`.subtitle-row[data-index="${idx}"]`);
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="animation: spin 1s linear infinite;"><path d="M12 4V2C6.48 2 2 6.48 2 12s4.48 10 10 10v-2c-4.42 0-8-3.58-8-8s3.58-8 8-8z"/></svg>';
    }

    try {
        const payload = ttsBuildOfficialPayload({
            model: document.getElementById('subtitle-model').value,
            text: entry.text,
            voiceId,
            speed: parseFloat(document.getElementById('subtitle-speed').value),
            vol: 1,
            audioFormat: 'mp3',
            languageBoost: document.getElementById('subtitle-language-boost').value,
        });
        const result = await callMinimax({
            officialPath: '/t2a_v2',
            body: payload,
            transformBody: ttsTransformForProvider,
        });
        const { blob: mp3Blob } = await ttsResolveAudio(result, 'mp3');

        const audioCtx = new AudioContext();
        const audioBuffer = await audioCtx.decodeAudioData(await mp3Blob.arrayBuffer());
        await audioCtx.close();

        const format = document.getElementById('subtitle-format').value;
        const outBlob = format === 'wav' ? audioBufferToWav(audioBuffer) : mp3Blob;

        if (subtitleAudios[idx]) URL.revokeObjectURL(subtitleAudios[idx].url);
        const url = URL.createObjectURL(outBlob);
        subtitleAudios[idx] = { blob: outBlob, url, duration: audioBuffer.duration, format };

        const audioRow = row.querySelector('.subtitle-row-audio');
        audioRow.style.display = 'block';
        const audioEl = document.getElementById(`subtitle-audio-${idx}`);
        audioEl.src = url;
        document.getElementById(`subtitle-duration-${idx}`).textContent = audioBuffer.duration.toFixed(2) + 's';
        const dl = document.getElementById(`subtitle-download-${idx}`);
        dl.href = url;
        dl.download = `subtitle_${idx + 1}.${format}`;

        const warn = overflowWarning(idx);
        row.querySelector('.subtitle-row-warn').textContent = warn ? '⚠ ' + warn : '';
        row.style.borderColor = warn ? 'rgba(255,165,0,0.5)' : 'var(--border-color)';

        await historySave('subtitle', `字幕 #${idx + 1}: ${entry.text.substring(0, 30)}`, outBlob, `subtitle_${idx + 1}.${format}`);
        updateMergeVisibility();
        return true;
    } catch (e) {
        console.error(`[subtitle] 第 ${idx + 1} 段生成失敗`, e);
        if (!subtitleBatchRunning) alert(`第 ${idx + 1} 段生成失敗：` + e.message);
        return false;
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = subtitleAudios[idx]
                ? '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M17.65 6.35A7.958 7.958 0 0012 4c-4.42 0-7.99 3.58-7.99 8s3.57 8 7.99 8c3.73 0 6.84-2.55 7.73-6h-2.08A5.99 5.99 0 0112 18c-3.31 0-6-2.69-6-6s2.69-6 6-6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z"/></svg>'
                : '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
            btn.title = subtitleAudios[idx] ? '重新生成' : '生成';
        }
    }
}

window.subtitleBatchGenerate = async function() {
    if (!subtitleEntries.length) { alert('請先上傳 SRT 字幕'); return; }
    if (subtitleBatchRunning) return;
    if (!getSelectedVoice()) { alert('請先選擇或輸入 Voice ID'); return; }

    const pending = subtitleEntries.map((_, i) => i).filter(i => !subtitleAudios[i]);
    if (!pending.length) { alert('所有段落都已生成，可直接合併下載'); return; }

    subtitleBatchRunning = true;
    subtitleBatchCancelled = false;
    const btn = document.getElementById('subtitle-batch-btn');
    const btnText = document.getElementById('subtitle-batch-btn-text');
    const spinner = document.getElementById('subtitle-spinner');
    const cancelBtn = document.getElementById('subtitle-cancel-btn');
    const progressEl = document.getElementById('subtitle-progress');
    const progressText = document.getElementById('subtitle-progress-text');
    const progressCount = document.getElementById('subtitle-progress-count');
    const progressBar = document.getElementById('subtitle-progress-bar');
    const statusEl = document.getElementById('subtitle-status');

    btn.disabled = true;
    spinner.style.display = 'inline-block';
    btnText.textContent = '生成中...';
    cancelBtn.style.display = 'inline-block';
    progressEl.style.display = 'block';
    statusEl.textContent = '';

    let done = 0, failed = 0;
    for (let k = 0; k < pending.length; k++) {
        if (subtitleBatchCancelled) break;
        const idx = pending[k];
        progressCount.textContent = `${k + 1} / ${pending.length}`;
        progressBar.style.width = `${((k + 1) / pending.length) * 100}%`;
        progressText.textContent = `生成第 ${idx + 1} 段：「${subtitleEntries[idx].text.substring(0, 25)}${subtitleEntries[idx].text.length > 25 ? '...' : ''}」`;
        const ok = await generateRow(idx);
        if (ok) done++; else failed++;
    }

    subtitleBatchRunning = false;
    btn.disabled = false;
    spinner.style.display = 'none';
    btnText.textContent = '批次生成語音';
    cancelBtn.style.display = 'none';

    const warnCount = subtitleEntries.filter((_, i) => overflowWarning(i)).length;
    let msg = subtitleBatchCancelled ? '已取消。' : '';
    msg += `成功 ${done} 段` + (failed ? `，失敗 ${failed} 段` : '') + (warnCount ? `，${warnCount} 段超長警告` : '');
    statusEl.textContent = msg;
    statusEl.className = 'status-message ' + (failed ? 'error' : 'success');
    progressText.textContent = subtitleBatchCancelled ? '已取消' : '批次生成完成';
};

window.subtitleCancelBatch = function() {
    subtitleBatchCancelled = true;
};

// ─── Timeline Merge ────────────────────────────────────────────────────────────

window.subtitleMergeAndDownload = async function() {
    const idxs = subtitleEntries.map((_, i) => i).filter(i => subtitleAudios[i]);
    if (!idxs.length) { alert('沒有已生成的音檔，請先生成語音'); return; }

    const btn = document.getElementById('subtitle-merge-btn');
    btn.disabled = true;
    btn.textContent = '合併中...';

    try {
        const audioCtx = new AudioContext();
        const normalize = document.getElementById('subtitle-normalize').checked;
        const buffers = {};
        for (const i of idxs) {
            let buf = await audioCtx.decodeAudioData(await subtitleAudios[i].blob.arrayBuffer());
            if (normalize) buf = normalizeAudioBuffer(buf);
            buffers[i] = buf;
        }

        const sr = audioCtx.sampleRate;
        const channels = Math.max(...idxs.map(i => buffers[i].numberOfChannels));
        const mode = document.getElementById('subtitle-merge-mode').value;
        let output, totalSec;

        if (mode === 'sequential') {
            // Sequential: concatenate in order with gaps, never overlapping
            const gap = parseFloat(document.getElementById('subtitle-gap').value) || 0;
            const gapSamples = Math.floor(gap * sr);
            const totalSamples = idxs.reduce((s, i) => s + buffers[i].length, 0) + gapSamples * (idxs.length - 1);
            output = audioCtx.createBuffer(channels, totalSamples, sr);
            let offset = 0;
            for (const i of idxs) {
                const buf = buffers[i];
                for (let ch = 0; ch < buf.numberOfChannels; ch++) {
                    output.copyToChannel(buf.getChannelData(ch), ch, offset);
                }
                offset += buf.length + gapSamples;
            }
            totalSec = totalSamples / sr;
        } else {
            // Timeline: place each segment at its start timecode
            totalSec = subtitleEntries[subtitleEntries.length - 1].end;
            for (const i of idxs) {
                totalSec = Math.max(totalSec, subtitleEntries[i].start + buffers[i].duration);
            }
            output = audioCtx.createBuffer(channels, Math.ceil(totalSec * sr), sr);

            // Additive mix so overlapping segments don't overwrite each other
            for (const i of idxs) {
                const buf = buffers[i];
                const offset = Math.round(subtitleEntries[i].start * sr);
                for (let ch = 0; ch < buf.numberOfChannels; ch++) {
                    const src = buf.getChannelData(ch);
                    const dst = output.getChannelData(ch);
                    for (let k = 0; k < src.length; k++) {
                        const pos = offset + k;
                        if (pos >= dst.length) break;
                        dst[pos] = Math.max(-1, Math.min(1, dst[pos] + src[k]));
                    }
                }
            }
        }
        await audioCtx.close();

        const mergedBlob = audioBufferToWav(output);
        if (subtitleMergedUrl) URL.revokeObjectURL(subtitleMergedUrl);
        subtitleMergedUrl = URL.createObjectURL(mergedBlob);

        const player = document.getElementById('subtitle-player');
        player.src = subtitleMergedUrl;
        const dl = document.getElementById('subtitle-download-merged');
        dl.href = subtitleMergedUrl;
        const filePrefix = mode === 'sequential' ? 'subtitle_sequential' : 'subtitle_timeline';
        dl.download = `${filePrefix}_${Date.now()}.wav`;

        const missing = subtitleEntries.length - idxs.length;
        const warnCount = idxs.filter(i => overflowWarning(i)).length;
        const modeLabel = mode === 'sequential' ? '序列輸出' : '時間軸對齊';
        document.getElementById('subtitle-merge-info').textContent =
            `${modeLabel}｜總長 ${totalSec.toFixed(2)}s｜已合併 ${idxs.length} 段` +
            (missing ? `｜${missing} 段未生成（略過）` : '') +
            (mode !== 'sequential' && warnCount ? `｜⚠ ${warnCount} 段超長，可能與下一段重疊` : '');
        document.getElementById('subtitle-merge-output').style.display = 'block';

        await historySave('subtitle', `字幕${modeLabel}合併 (${idxs.length} 段, ${totalSec.toFixed(1)}s)`, mergedBlob, dl.download);

        const a = document.createElement('a');
        a.href = subtitleMergedUrl;
        a.download = dl.download;
        a.click();
    } catch (e) {
        alert('合併失敗：' + e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '合併 WAV';
    }
};

// ─── ZIP Download ──────────────────────────────────────────────────────────────

window.subtitleDownloadZip = async function() {
    const idxs = subtitleEntries.map((_, i) => i).filter(i => subtitleAudios[i]);
    if (!idxs.length) { alert('沒有已生成的音檔，請先生成語音'); return; }
    if (typeof JSZip === 'undefined') { alert('JSZip 尚未載入，請確認網路連線後重新整理'); return; }

    const btn = document.getElementById('subtitle-zip-btn');
    btn.disabled = true;
    btn.textContent = '打包中...';

    try {
        const zip = new JSZip();
        for (const i of idxs) {
            const name = `subtitle_${String(i + 1).padStart(3, '0')}.${subtitleAudios[i].format}`;
            zip.file(name, subtitleAudios[i].blob);
        }
        const blob = await zip.generateAsync({ type: 'blob' });
        const filename = `subtitle_segments_${Date.now()}.zip`;
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        await historySave('subtitle', `字幕語音打包 (${idxs.length} 段)`, blob, filename);
    } catch (e) {
        alert('打包失敗：' + e.message);
    } finally {
        btn.disabled = false;
        btn.textContent = '打包下載 ZIP';
    }
};

// ─── Sample / Back ─────────────────────────────────────────────────────────────

window.subtitleLoadSample = function() {
    loadSrtContent(SAMPLE_SRT, '範例字幕');
};

window.subtitleBackToUpload = function() {
    if (subtitleBatchRunning) { alert('批次生成中，請先取消'); return; }
    clearAllAudios();
    subtitleEntries = [];
    document.getElementById('subtitle-table-section').style.display = 'none';
    document.getElementById('subtitle-merge-result').style.display = 'none';
    document.getElementById('subtitle-upload-section').style.display = 'block';
    document.getElementById('subtitle-status').textContent = '';
};

// ─── Init ──────────────────────────────────────────────────────────────────────

export function init() {
    const fileInput = document.getElementById('subtitle-file');
    fileInput.addEventListener('change', async () => {
        const file = fileInput.files[0];
        if (!file) return;
        const content = await file.text();
        loadSrtContent(content, file.name);
        fileInput.value = '';
    });

    // Drag & drop SRT onto upload zone
    const dropZone = document.getElementById('subtitle-drop-zone');
    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--subtitle-accent)';
    });
    dropZone.addEventListener('dragleave', () => {
        dropZone.style.borderColor = 'var(--border-color)';
    });
    dropZone.addEventListener('drop', async (e) => {
        e.preventDefault();
        dropZone.style.borderColor = 'var(--border-color)';
        const file = e.dataTransfer.files[0];
        if (!file) return;
        if (!/\.srt$/i.test(file.name) && file.type !== 'text/plain') {
            alert('請上傳 .srt 字幕檔案');
            return;
        }
        loadSrtContent(await file.text(), file.name);
    });

    // Voice select: inject shared options, handle custom
    const voiceSel = document.getElementById('subtitle-voice');
    voiceSel.innerHTML = dialogVoiceOptions;
    const customInput = document.getElementById('subtitle-custom-voice');
    voiceSel.addEventListener('change', () => {
        customInput.style.display = voiceSel.value === 'custom' ? 'block' : 'none';
    });

    // Speed slider sync
    const speedEl = document.getElementById('subtitle-speed');
    const speedVal = document.getElementById('subtitle-speed-val');
    speedEl.addEventListener('input', () => { speedVal.textContent = speedEl.value; });
    speedVal.textContent = speedEl.value;

    // Merge mode: gap setting only applies to sequential output
    const modeSel = document.getElementById('subtitle-merge-mode');
    const gapSetting = document.getElementById('subtitle-gap-setting');
    modeSel.addEventListener('change', () => {
        gapSetting.style.display = modeSel.value === 'sequential' ? 'block' : 'none';
    });
    const gapEl = document.getElementById('subtitle-gap');
    const gapVal = document.getElementById('subtitle-gap-val');
    gapEl.addEventListener('input', () => { gapVal.textContent = gapEl.value; });
    gapVal.textContent = gapEl.value;

    // Normalize toggle
    const norm = document.getElementById('subtitle-normalize');
    const track = document.getElementById('subtitle-normalize-track');
    const thumb = document.getElementById('subtitle-normalize-thumb');
    function updateToggle() {
        const on = norm.checked;
        track.style.background = on ? 'var(--subtitle-accent)' : '#555';
        thumb.style.left = on ? '20px' : '2px';
    }
    norm.addEventListener('change', updateToggle);
    updateToggle();
}