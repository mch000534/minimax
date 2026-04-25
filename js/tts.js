// tts.js — TTS (Text-to-Speech) Logic Module for MiniMax AI Studio SPA

import { state, hexToUint8Array, getApiKey, getPreviewText, historySave, switchTab } from './shared.js';

export function init() {
    // ─── DOM References ────────────────────────────────────────────────────────
    const ttsBtn = document.getElementById('tts-btn');
    const ttsSpinner = document.getElementById('tts-spinner');
    const ttsBtnText = document.getElementById('tts-btn-text');
    const ttsStatus = document.getElementById('tts-status');
    const ttsResult = document.getElementById('tts-result');
    const ttsPlayer = document.getElementById('tts-player');
    const ttsInfo = document.getElementById('tts-info');
    const ttsDownload = document.getElementById('tts-download');
    const ttsVoiceSelect = document.getElementById('tts-voice');
    const ttsCustomVoice = document.getElementById('tts-custom-voice');
    const ttsTextInput = document.getElementById('tts-input');
    const ttsCharCount = document.getElementById('tts-char-count');
    const ttsInterjection = document.getElementById('tts-interjection');
    const ttsModelSelect = document.getElementById('tts-model');
    const ttsPreviewBtn = document.getElementById('tts-preview-btn');
    const ttsPreviewAudio = document.getElementById('tts-preview-audio');

    // Store on state for cross-module access
    state.ttsVoiceSelect = ttsVoiceSelect;
    state.ttsCustomVoice = ttsCustomVoice;

    // ─── Voice Select Change ──────────────────────────────────────────────────
    ttsVoiceSelect.addEventListener('change', () => {
        ttsCustomVoice.style.display = (ttsVoiceSelect.value === 'custom') ? 'block' : 'none';
        if (ttsVoiceSelect.value === 'custom' &&
            state.vmAllVoices.voice_cloning.length === 0 &&
            state.vmAllVoices.voice_generation.length === 0 &&
            state.vmAllVoices.system_voice.length === 0) {
            window.vmFetchVoices && window.vmFetchVoices();
        }
    });

    // ─── TTS Preview Voice ────────────────────────────────────────────────────
    async function ttsPreviewVoice() {
        const apiKey = getApiKey();
        if (!apiKey) { alert('請先輸入 API Key'); return; }

        let voiceId = ttsVoiceSelect.value;
        if (voiceId === 'custom') voiceId = ttsCustomVoice.value.trim();
        if (!voiceId) { alert('請先選擇或輸入 Voice ID'); return; }

        const languageBoost = document.getElementById('tts-language-boost').value;
        const previewText = getPreviewText(languageBoost);

        ttsPreviewBtn.disabled = true;
        ttsPreviewBtn.textContent = '載入中...';

        try {
            const resp = await fetch('https://api.minimax.io/v1/t2a_v2', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + apiKey },
                body: JSON.stringify({
                    model: ttsModelSelect.value,
                    text: previewText,
                    stream: false,
                    voice_setting: { voice_id: voiceId, speed: 1, vol: 1, pitch: 0 },
                    audio_setting: { sample_rate: 32000, bitrate: 128000, format: 'mp3', channel: 1 },
                    language_boost: languageBoost,
                    output_format: 'hex'
                })
            });
            const result = await resp.json();
            if (result.base_resp && result.base_resp.status_code !== 0) throw new Error(result.base_resp.status_msg);

            const hex = result.data.audio;
            const bytes = hexToUint8Array(hex);
            if (ttsPreviewAudio.src) URL.revokeObjectURL(ttsPreviewAudio.src);
            ttsPreviewAudio.src = URL.createObjectURL(new Blob([bytes], { type: 'audio/mp3' }));
            ttsPreviewAudio.style.display = 'block';
            ttsPreviewAudio.play();
        } catch (e) {
            alert('試聽失敗：' + e.message);
        } finally {
            ttsPreviewBtn.disabled = false;
            ttsPreviewBtn.textContent = '試聽';
        }
    }

    ttsPreviewBtn.addEventListener('click', ttsPreviewVoice);

    // ─── TTS Insert Text (for inline onclick) ─────────────────────────────────
    window.ttsInsertText = function(text) {
        const textarea = document.getElementById('tts-input');
        const start = textarea.selectionStart;
        const val = textarea.value;
        textarea.value = val.substring(0, start) + text + val.substring(textarea.selectionEnd);
        textarea.selectionStart = textarea.selectionEnd = start + text.length;
        textarea.focus();
        // Update char count
        ttsCharCount.textContent = `${textarea.value.length} / 10000`;
    };

    // ─── Interjection Change ──────────────────────────────────────────────────
    ttsInterjection.addEventListener('change', () => {
        if (ttsInterjection.value) {
            window.ttsInsertText(ttsInterjection.value);
            ttsInterjection.value = '';
        }
    });

    // ─── Model Change (interjection support) ──────────────────────────────────
    ttsModelSelect.addEventListener('change', () => {
        const is28 = ttsModelSelect.value.includes('2.8');
        ttsInterjection.disabled = !is28;
        if (!is28) ttsInterjection.value = '';
    });

    // ─── Char Count ───────────────────────────────────────────────────────────
    ttsTextInput.addEventListener('input', () => {
        ttsCharCount.textContent = `${ttsTextInput.value.length} / 10000`;
    });
    // Initial count
    ttsCharCount.textContent = `${ttsTextInput.value.length} / 10000`;

    // ─── TTS Generation Button ────────────────────────────────────────────────
    ttsBtn.addEventListener('click', async () => {
        const apiKey = getApiKey();
        if (!apiKey) { alert('請先輸入 API Key'); return; }
        const text = ttsTextInput.value.trim();
        if (!text) { alert('請輸入文字'); return; }

        ttsBtn.disabled = true;
        ttsSpinner.style.display = 'inline-block';
        ttsBtnText.textContent = '生成中...';
        ttsResult.style.display = 'none';
        ttsStatus.textContent = '正在生成語音...';
        ttsStatus.className = 'status-message';
        ttsStatus.style.transition = 'opacity 0.5s';
        ttsStatus.style.opacity = '1';

        const voiceId = ttsVoiceSelect.value === 'custom' ? ttsCustomVoice.value.trim() : ttsVoiceSelect.value;
        if (!voiceId) { alert('請選擇聲音角色'); ttsBtn.disabled = false; ttsSpinner.style.display = 'none'; ttsBtnText.textContent = '立即生成語音'; return; }

        try {
            const payload = {
                model: ttsModelSelect.value,
                text,
                stream: false,
                voice_setting: {
                    voice_id: voiceId,
                    speed: parseFloat(document.getElementById('tts-speed').value),
                    vol: parseFloat(document.getElementById('tts-vol').value),
                    pitch: 0
                },
                audio_setting: {
                    sample_rate: 32000,
                    bitrate: 128000,
                    format: document.getElementById('tts-format').value,
                    channel: 1
                },
                language_boost: document.getElementById('tts-language-boost').value,
                output_format: 'hex'
            };

            // Optional: emotion (2.6+ models)
            const emotionEl = document.getElementById('tts-emotion');
            if (emotionEl && emotionEl.value) payload.emotion = emotionEl.value;

            // Optional: sound effects (2.6+ models)
            const soundEffectsEl = document.getElementById('tts-sound-effects');
            if (soundEffectsEl && soundEffectsEl.value) payload.sound_effects = soundEffectsEl.value;

            // Optional: voice modify (2.8+ models)
            const timbreEl = document.getElementById('tts-timbre');
            const modifyPitchEl = document.getElementById('tts-voice-modify-pitch');
            const intensityEl = document.getElementById('tts-intensity');
            if (timbreEl && parseInt(timbreEl.value) !== 0 ||
                modifyPitchEl && parseInt(modifyPitchEl.value) !== 0 ||
                intensityEl && parseInt(intensityEl.value) !== 0) {
                payload.voice_modify = {};
                if (timbreEl) payload.voice_modify.timbre = parseInt(timbreEl.value);
                if (modifyPitchEl) payload.voice_modify.pitch = parseInt(modifyPitchEl.value);
                if (intensityEl) payload.voice_modify.intensity = parseInt(intensityEl.value);
            }

            const response = await fetch("https://api.minimax.io/v1/t2a_v2", {
                method: "POST",
                headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
                body: JSON.stringify(payload)
            });
            if (response.status === 200) {
                const result = await response.json();
                if (result.base_resp && result.base_resp.status_code !== 0) throw new Error(result.base_resp.status_msg);
                const audioBytes = hexToUint8Array(result.data.audio);
                const format = document.getElementById('tts-format').value;
                const blob = new Blob([audioBytes], { type: `audio/${format}` });
                const url = URL.createObjectURL(blob);
                ttsPlayer.src = url;
                ttsPlayer.play();
                if (result.extra_info) {
                    ttsInfo.textContent = `時長: ${(result.extra_info.audio_length / 1000).toFixed(2)}s | 字數: ${result.extra_info.word_count}`;
                }
                ttsDownload.href = url;
                ttsDownload.download = `minimax_tts_${Date.now()}.${format}`;
                ttsDownload.textContent = `下載 ${format.toUpperCase()}`;
                ttsResult.style.display = 'block';
                ttsStatus.textContent = '生成成功！';
                ttsStatus.className = 'status-message success';
                historySave('tts', ttsTextInput.value.substring(0, 50) || '(無文字)', blob, `minimax_tts_${Date.now()}.${format}`);
            } else {
                const err = await response.text();
                throw new Error(err);
            }
        } catch (e) {
            console.error(e);
            ttsStatus.textContent = '錯誤: ' + e.message;
            ttsStatus.className = 'status-message error';
        } finally {
            ttsBtn.disabled = false;
            ttsSpinner.style.display = 'none';
            ttsBtnText.textContent = '立即生成語音';
            setTimeout(() => {
                ttsStatus.style.opacity = '0';
                setTimeout(() => { ttsStatus.textContent = ''; }, 500);
            }, 5000);
        }
    });

    // ─── Dispatch initial model change ────────────────────────────────────────
    ttsModelSelect.dispatchEvent(new Event('change'));
}
