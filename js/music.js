import { hexToUint8Array, getApiKey, historySave } from './shared.js';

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
        const apiKey = getApiKey();
        if (!apiKey) { alert('請輸入 Global API Key'); return; }

        const model = document.getElementById('music-model').value;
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

        const payload = {
            model,
            stream: false,
            output_format: 'hex',
            audio_setting: {
                sample_rate: parseInt(document.getElementById('music-sample-rate').value),
                bitrate: parseInt(document.getElementById('music-bitrate').value),
                format: document.getElementById('music-format').value
            }
        };
        if (prompt) payload.prompt = prompt;
        if (!isInstrumental) payload.lyrics = lyrics;
        if (isInstrumental) payload.is_instrumental = true;
        if (lyricsOptimizer) payload.lyrics_optimizer = true;

        try {
            const response = await fetch("https://api.minimax.io/v1/music_generation", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
                body: JSON.stringify(payload)
            });

            if (response.status === 200) {
                const result = await response.json();
                if (result.base_resp && result.base_resp.status_code !== 0) throw new Error(result.base_resp.status_msg);

                if (result.data && result.data.status === 1) throw new Error('任務處理中 (Status 1) - 請稍後再試或檢查 Console');
                if (!result.data || !result.data.audio) throw new Error('未返回音頻數據');

                const audioBytes = hexToUint8Array(result.data.audio);
                const format = document.getElementById('music-format').value;
                const blob = new Blob([audioBytes], { type: `audio/${format}` });
                const url = URL.createObjectURL(blob);

                musicPlayer.src = url;
                musicPlayer.play();

                if (result.extra_info) {
                    const dur = (result.extra_info.music_duration / 1000).toFixed(2);
                    musicInfo.textContent = `時長: ${dur}s | 頻率: ${result.extra_info.music_sample_rate}Hz`;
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
                const err = await response.text();
                throw new Error(err);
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
