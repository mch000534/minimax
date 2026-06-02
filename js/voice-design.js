import { state, hexToUint8Array, historySave, switchTab, callMinimax, getCurrentProvider, warnIfUnsupported } from './shared.js';

let vdGeneratedVoiceId = null;

export function init() {
    // Preview text character counter
    document.getElementById('vd-preview-text').addEventListener('input', () => {
        const len = document.getElementById('vd-preview-text').value.length;
        const counter = document.getElementById('vd-char-count');
        counter.textContent = `${len} / 500`;
        counter.style.color = len > 500 ? '#ff6b6b' : 'var(--text-secondary)';
    });

    // Initial provider check + listen for changes
    warnIfUnsupported('voice_design', 'vd-provider-warning');
    window.addEventListener('minimax-provider-change', () => {
        warnIfUnsupported('voice_design', 'vd-provider-warning');
    });

    // Main design button
    document.getElementById('vd-btn').addEventListener('click', async () => {
        if (getCurrentProvider() === 'dmxapi') {
            alert('聲音設計僅官方 API 支援，請切換 API 來源');
            return;
        }

        const prompt = document.getElementById('vd-prompt').value.trim();
        const previewText = document.getElementById('vd-preview-text').value.trim();
        const customId = document.getElementById('vd-custom-id').value.trim();

        if (!prompt) { alert('請輸入聲音描述'); return; }
        if (!previewText) { alert('請輸入預覽文字'); return; }
        if (previewText.length > 500) { alert('預覽文字不能超過 500 字元'); return; }

        const btn = document.getElementById('vd-btn');
        const spinner = document.getElementById('vd-spinner');
        const btnText = document.getElementById('vd-btn-text');
        const statusEl = document.getElementById('vd-status');
        const resultEl = document.getElementById('vd-result');

        btn.disabled = true;
        spinner.style.display = 'inline-block';
        btnText.textContent = '設計中...';
        statusEl.textContent = '正在設計聲音，請稍候...';
        statusEl.style.color = 'var(--text-secondary)';
        resultEl.style.display = 'none';

        try {
            const body = { prompt, preview_text: previewText };
            if (customId) body.voice_id = customId;

            const { data } = await callMinimax({
                officialPath: '/voice_design',
                body,
            });

            vdGeneratedVoiceId = data.voice_id;

            // Decode hex audio
            const hex = data.trial_audio;
            const bytes = hexToUint8Array(hex);
            const audioUrl = URL.createObjectURL(new Blob([bytes], { type: 'audio/mp3' }));
            const player = document.getElementById('vd-player');
            if (player.src) URL.revokeObjectURL(player.src);
            player.src = audioUrl;

            document.getElementById('vd-voice-id-display').textContent = `Voice ID：${vdGeneratedVoiceId}`;
            resultEl.style.display = 'block';
            player.play();

            statusEl.textContent = '聲音設計完成！';
            statusEl.style.color = 'var(--vd-accent)';
            const vdBlob = new Blob([bytes], { type: 'audio/mp3' });
            const vdPromptVal = document.getElementById('vd-prompt').value.substring(0, 50) || vdGeneratedVoiceId;
            historySave('voice_design', vdPromptVal, vdBlob, `${vdGeneratedVoiceId}.mp3`);
        } catch (e) {
            statusEl.textContent = '設計失敗：' + e.message;
            statusEl.style.color = '#ff6b6b';
        } finally {
            btn.disabled = false;
            spinner.style.display = 'none';
            btnText.textContent = '設計聲音';
        }
    });

    // Apply voice to TTS
    window.vdApplyVoice = function() {
        if (!vdGeneratedVoiceId) return;
        state.ttsVoiceSelect.value = 'custom';
        state.ttsCustomVoice.style.display = 'block';
        state.ttsCustomVoice.value = vdGeneratedVoiceId;
        switchTab('tts');
    };

    // Copy voice ID
    window.vdCopyVoiceId = function() {
        if (!vdGeneratedVoiceId) return;
        navigator.clipboard.writeText(vdGeneratedVoiceId).then(() => {
            const btn = document.getElementById('vd-copy-btn');
            btn.textContent = '已複製！';
            setTimeout(() => { btn.textContent = '複製 Voice ID'; }, 2000);
        });
    };
}
