import { hexToUint8Array, historySave, callMinimax, getCurrentProvider, streamSseHexAudio } from './shared.js';

export function init() {
    const musicBtn = document.getElementById('music-btn');
    const musicSpinner = document.getElementById('music-spinner');
    const musicBtnText = document.getElementById('music-btn-text');
    const musicStatus = document.getElementById('music-status');
    const musicResult = document.getElementById('music-result');
    const musicPlayer = document.getElementById('music-player');
    const musicInfo = document.getElementById('music-info');
    const musicDownload = document.getElementById('music-download');

    // Model change handler
    window.musicOnModelChange = function() {
        const isPlus = document.getElementById('music-model').value === 'music-2.5+';
        const instrEl = document.getElementById('music-instrumental');
        if (!isPlus) {
            instrEl.checked = false;
            musicOnInstrumentalChange();
        }
        instrEl.closest('label').style.opacity = isPlus ? '1' : '0.4';
        instrEl.disabled = !isPlus;
    };

    window.musicOnInstrumentalChange = function() {
        const isInstr = document.getElementById('music-instrumental').checked;
        const lyricsGroup = document.getElementById('music-lyrics-group');
        lyricsGroup.style.opacity = isInstr ? '0.4' : '1';
        document.getElementById('music-lyrics').disabled = isInstr;
        if (isInstr) {
            document.getElementById('music-lyrics-optimizer').checked = false;
        }
    };

    window.musicOnLyricsOptimizerChange = function() {
        const isOpt = document.getElementById('music-lyrics-optimizer').checked;
        if (isOpt) {
            document.getElementById('music-instrumental').checked = false;
            musicOnInstrumentalChange();
        }
    };

    window.musicInsertTag = function(tag) {
        const el = document.getElementById('music-lyrics');
        const start = el.selectionStart;
        const val = el.value;
        let ins = tag;
        if (start > 0 && val[start - 1] !== '\n') ins = '\n' + ins;
        ins += '\n';
        el.value = val.substring(0, start) + ins + val.substring(el.selectionEnd);
        el.selectionStart = el.selectionEnd = start + ins.length;
        el.focus();
    };

    musicBtn.addEventListener('click', async () => {
        const model = document.getElementById('music-model').value;
        const providerId = getCurrentProvider();
        if (providerId === 'dmxapi' && model !== 'music-2.5') {
            alert(`DMXAPI 目前僅支援 music-2.5，請切換模型或 API 來源`);
            return;
        }

        const isInstrumental = document.getElementById('music-instrumental').checked;
        const lyricsOptimizer = document.getElementById('music-lyrics-optimizer').checked;
        const lyrics = document.getElementById('music-lyrics').value.trim();
        const prompt = document.getElementById('music-prompt').value.trim();

        if (isInstrumental && !prompt) { alert('純音樂模式需填寫音樂描述 (Prompt)'); return; }
        if (!isInstrumental && !lyricsOptimizer && !lyrics) { alert('請輸入歌詞，或啟用「AI 自動生成歌詞」'); return; }

        musicBtn.disabled = true;
        musicSpinner.style.display = 'inline-block';
        musicBtnText.textContent = '生成中...';
        musicResult.style.display = 'none';

        musicStatus.textContent = '正在生成音樂 (可能比較久)...';
        musicStatus.className = 'status-message';
        musicStatus.style.transition = 'opacity 0.5s';
        musicStatus.style.opacity = '1';

        const audioSetting = {
            sample_rate: parseInt(document.getElementById('music-sample-rate').value),
            bitrate: parseInt(document.getElementById('music-bitrate').value),
            format: document.getElementById('music-format').value
        };

        // Official-shape body (for api.minimax.io/v1/music_generation)
        const body = {
            model,
            stream: false,
            output_format: 'hex',
            audio_setting: audioSetting,
        };
        if (prompt) body.prompt = prompt;
        if (!isInstrumental) body.lyrics = lyrics;
        if (isInstrumental) body.is_instrumental = true;
        if (lyricsOptimizer) body.lyrics_optimizer = true;

        try {
            // dmxapi 分支：欄位改名 prompt→input。
            const transformBody = providerId === 'dmxapi'
                ? (b) => {
                    const { prompt: p, is_instrumental, lyrics_optimizer, output_format, ...rest } = b;
                    const out = { ...rest, stream: false };
                    if (p) out.input = p;
                    return out;
                }
                : undefined;

            let rawOuter = null;
            let audioHex = null;

            try {
                const r = await callMinimax({
                    officialPath: '/music_generation',
                    dmxapiPath: '/responses',
                    body,
                    transformBody,
                });
                rawOuter = r.data || {};
            } catch (e) {
                // DMXAPI 可能因 JSON 解析失敗（返回 SSE）而拋錯，嘗試 SSE fallback
                if (providerId !== 'dmxapi') throw e;
                console.warn('[music] JSON 路徑失敗，改用 SSE：', e.message);
            }

            if (rawOuter && providerId === 'dmxapi') {
                const payload = (rawOuter.data && typeof rawOuter.data === 'object' && rawOuter.data.audio)
                    ? rawOuter.data : rawOuter;
                audioHex = payload.audio;
            } else if (rawOuter && providerId === 'official') {
                audioHex = rawOuter?.data?.audio;
            }

            // SSE fallback for dmxapi
            if (!audioHex && providerId === 'dmxapi') {
                musicStatus.textContent = '以 SSE 串流接收音樂...';
                const sseBody = { model, stream: true };
                if (prompt) sseBody.input = prompt;
                if (!isInstrumental && lyrics) sseBody.lyrics = lyrics;
                sseBody.audio_setting = audioSetting;

                const { response: sseResp } = await callMinimax({
                    officialPath: '/music_generation',
                    dmxapiPath: '/responses',
                    body: sseBody,
                    sse: true,
                    rawResponse: true,
                });
                const sseResult = await streamSseHexAudio({
                    response: sseResp,
                    fallbackFormat: audioSetting.format || 'mp3',
                    onProgress: ({ hexLength }) => {
                        musicStatus.textContent = `SSE 串流中... 已接收 ${(hexLength / 2).toLocaleString()} bytes`;
                    },
                });
                audioHex = null; // 改用 sseResult.blob

                const url = URL.createObjectURL(sseResult.blob);
                musicPlayer.src = url;
                try { await musicPlayer.play(); } catch (pe) { console.warn('[music SSE] autoplay blocked:', pe); }

                musicResult.style.display = 'block';

                if (sseResult.info) {
                    const dur = sseResult.info.music_duration ? (sseResult.info.music_duration / 1000).toFixed(2) : '?';
                    const sr = sseResult.info.music_sample_rate || '?';
                    musicInfo.textContent = `時長: ${dur}s | 頻率: ${sr}Hz (SSE)`;
                }

                musicDownload.href = url;
                musicDownload.download = `minimax_music_${Date.now()}.${sseResult.format}`;
                musicDownload.textContent = `下載 ${sseResult.format.toUpperCase()}`;
                musicStatus.textContent = '生成成功 (SSE)！';
                musicStatus.className = 'status-message success';
                const musicPromptVal = document.getElementById('music-prompt').value.substring(0, 50) || '(無描述)';
                historySave('music', musicPromptVal, sseResult.blob, `minimax_music_${Date.now()}.${sseResult.format}`);
            } else if (audioHex) {
                // JSON 路徑
                const format = document.getElementById('music-format').value;
                const audioBytes = hexToUint8Array(audioHex);
                const blob = new Blob([audioBytes], { type: `audio/${format}` });
                const url = URL.createObjectURL(blob);

                musicPlayer.src = url;
                musicPlayer.play();

                const extraInfo = rawOuter.extra_info || rawOuter?.data?.extra_info || null;
                if (extraInfo) {
                    const dur = (extraInfo.music_duration / 1000).toFixed(2);
                    musicInfo.textContent = `時長: ${dur}s | 頻率: ${extraInfo.music_sample_rate}Hz`;
                }

                musicDownload.href = url;
                musicDownload.download = `minimax_music_${Date.now()}.${format}`;
                musicDownload.textContent = `下載 ${format.toUpperCase()}`;
                musicResult.style.display = 'block';
                musicStatus.textContent = '生成成功！';
                musicStatus.className = 'status-message success';
                const musicPromptVal = document.getElementById('music-prompt').value.substring(0, 50) || '(無描述)';
                historySave('music', musicPromptVal, blob, `minimax_music_${Date.now()}.${format}`);
            } else {
                throw new Error('未返回音頻數據');
            }
        } catch (e) {
            console.error(e);
            musicStatus.textContent = '錯誤: ' + e.message;
            musicStatus.className = 'status-message error';
        } finally {
            musicBtn.disabled = false;
            musicSpinner.style.display = 'none';
            musicBtnText.textContent = '立即生成音樂';
            setTimeout(() => {
                musicStatus.style.opacity = '0';
                setTimeout(() => { musicStatus.textContent = ''; }, 500);
            }, 5000);
        }
    });
}
