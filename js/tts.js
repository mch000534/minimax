// tts.js — TTS (Text-to-Speech) Logic Module for MiniMax AI Studio SPA

import { state, hexToUint8Array, getPreviewText, historySave, switchTab,
    callMinimax, ttsBuildExtras, ttsResolveAudio, ttsBuildOfficialPayload, ttsTransformForProvider,
    isDmxapiSupportedModel, getCurrentProvider } from './shared.js';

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
        let voiceId = ttsVoiceSelect.value;
        if (voiceId === 'custom') voiceId = ttsCustomVoice.value.trim();
        if (!voiceId) { alert('請先選擇或輸入 Voice ID'); return; }

        const model = ttsModelSelect.value;
        if (getCurrentProvider() === 'dmxapi' && !isDmxapiSupportedModel(model)) {
            alert(`DMXAPI 不支援模型 ${model}，請切換 speech-2.6 或 speech-2.8`);
            return;
        }

        const languageBoost = document.getElementById('tts-language-boost').value;
        const previewText = getPreviewText(languageBoost);

        ttsPreviewBtn.disabled = true;
        ttsPreviewBtn.textContent = '載入中...';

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
                rawResponse: getCurrentProvider() === 'dmxapi' && model.startsWith('speech-2.6'),
            });
            const { blob } = await ttsResolveAudio(result, 'mp3');
            if (ttsPreviewAudio.src) URL.revokeObjectURL(ttsPreviewAudio.src);
            ttsPreviewAudio.src = URL.createObjectURL(blob);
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
        const text = ttsTextInput.value.trim();
        if (!text) { alert('請輸入文字'); return; }
        const model = ttsModelSelect.value;
        if (getCurrentProvider() === 'dmxapi' && !isDmxapiSupportedModel(model)) {
            alert(`DMXAPI 不支援模型 ${model}，請切換 speech-2.6 或 speech-2.8`);
            return;
        }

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
            const audioFormat = document.getElementById('tts-format').value;
            const payload = ttsBuildOfficialPayload({
                model,
                text,
                voiceId,
                speed: parseFloat(document.getElementById('tts-speed').value),
                vol: parseFloat(document.getElementById('tts-vol').value),
                audioFormat,
                languageBoost: document.getElementById('tts-language-boost').value,
                extras: ttsBuildExtras(),
            });

            const result = await callMinimax({
                officialPath: '/t2a_v2',
                body: payload,
                transformBody: ttsTransformForProvider,
                rawResponse: getCurrentProvider() === 'dmxapi' && model.startsWith('speech-2.6'),
            });
            const { blob, format: resolvedFormat, info } = await ttsResolveAudio(result, audioFormat);
            const url = URL.createObjectURL(blob);
            ttsPlayer.src = url;
            ttsPlayer.play();
            if (info) {
                ttsInfo.textContent = `時長: ${(info.audio_length / 1000).toFixed(2)}s | 字數: ${info.word_count}`;
            } else {
                ttsInfo.textContent = '(DMXAPI 串流模式無附加資訊)';
            }
            ttsDownload.href = url;
            ttsDownload.download = `minimax_tts_${Date.now()}.${resolvedFormat}`;
            ttsDownload.textContent = `下載 ${resolvedFormat.toUpperCase()}`;
            ttsResult.style.display = 'block';
            ttsStatus.textContent = '生成成功！';
            ttsStatus.className = 'status-message success';
            historySave('tts', ttsTextInput.value.substring(0, 50) || '(無文字)', blob, `minimax_tts_${Date.now()}.${resolvedFormat}`);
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
