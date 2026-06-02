// voice-clone.js — Voice Clone module for MiniMax AI Studio SPA

import { state, switchTab, callMinimax, getCurrentProvider } from './shared.js';

// ─── Recording state (module-scoped) ─────────────────────────────────────────

let vcMediaRecorder = null;
let vcRecordChunks = [];
let vcRecordTimerInterval = null;
let vcRecordSeconds = 0;
let vcRecordingBlob = null;
let studioSelectedCloneFile = null;

// ─── Window-attached functions for inline onclick ────────────────────────────

window.vcSwitchSource = function(src) {
    document.getElementById('vc-tab-upload').classList.toggle('active', src === 'upload');
    document.getElementById('vc-tab-record').classList.toggle('active', src === 'record');
    document.getElementById('vc-panel-upload').style.display = src === 'upload' ? 'block' : 'none';
    document.getElementById('vc-panel-record').style.display = src === 'record' ? 'block' : 'none';
};

window.vcToggleRecord = async function() {
    if (vcMediaRecorder && vcMediaRecorder.state === 'recording') {
        vcMediaRecorder.stop();
        return;
    }
    try {
        const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
        vcRecordChunks = [];
        vcRecordSeconds = 0;
        vcRecordingBlob = null;
        document.getElementById('vc-record-preview').style.display = 'none';

        const mimeType = MediaRecorder.isTypeSupported('audio/webm;codecs=opus')
            ? 'audio/webm;codecs=opus'
            : MediaRecorder.isTypeSupported('audio/ogg;codecs=opus')
                ? 'audio/ogg;codecs=opus'
                : 'audio/webm';

        vcMediaRecorder = new MediaRecorder(stream, { mimeType });

        vcMediaRecorder.ondataavailable = e => { if (e.data.size > 0) vcRecordChunks.push(e.data); };

        vcMediaRecorder.onstop = () => {
            stream.getTracks().forEach(t => t.stop());
            clearInterval(vcRecordTimerInterval);

            vcRecordingBlob = new Blob(vcRecordChunks, { type: mimeType });
            const url = URL.createObjectURL(vcRecordingBlob);
            document.getElementById('vc-record-audio').src = url;
            document.getElementById('vc-record-preview').style.display = 'block';

            const btn = document.getElementById('vc-record-btn');
            btn.classList.remove('recording');
            document.getElementById('vc-record-icon').innerHTML = '<path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3zm-1 3a1 1 0 0 1 2 0v8a1 1 0 0 1-2 0V4zM7 11a5 5 0 0 0 10 0h2a7 7 0 0 1-6 6.92V20h2v2H9v-2h2v-2.08A7 7 0 0 1 5 11h2z" fill="currentColor"/>';
            document.getElementById('vc-record-status').textContent = `錄音完成（${vcRecordSeconds} 秒）`;
        };

        vcMediaRecorder.start(100);
        const btn = document.getElementById('vc-record-btn');
        btn.classList.add('recording');
        document.getElementById('vc-record-icon').innerHTML = '<rect x="6" y="6" width="12" height="12" rx="2" fill="currentColor"/>';
        document.getElementById('vc-record-status').textContent = '錄音中…點擊停止';

        vcRecordTimerInterval = setInterval(() => {
            vcRecordSeconds++;
            const m = String(Math.floor(vcRecordSeconds / 60)).padStart(2, '0');
            const s = String(vcRecordSeconds % 60).padStart(2, '0');
            document.getElementById('vc-record-timer').textContent = `${m}:${s}`;
            if (vcRecordSeconds >= 300) vcMediaRecorder.stop();
        }, 1000);

    } catch (err) {
        alert('無法存取麥克風：' + err.message);
    }
};

// ─── Internal helper ─────────────────────────────────────────────────────────

async function vcBlobToWav(blob) {
    const arrayBuffer = await blob.arrayBuffer();
    const audioCtx = new AudioContext();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);
    await audioCtx.close();

    const numCh = audioBuffer.numberOfChannels;
    const sr = audioBuffer.sampleRate;
    const len = audioBuffer.length;
    const dataSize = len * numCh * 2;
    const buf = new ArrayBuffer(44 + dataSize);
    const v = new DataView(buf);

    const ws = (off, s) => { for (let i = 0; i < s.length; i++) v.setUint8(off + i, s.charCodeAt(i)); };
    ws(0, 'RIFF'); v.setUint32(4, 36 + dataSize, true);
    ws(8, 'WAVE'); ws(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true);
    v.setUint16(22, numCh, true); v.setUint32(24, sr, true);
    v.setUint32(28, sr * numCh * 2, true); v.setUint16(32, numCh * 2, true);
    v.setUint16(34, 16, true); ws(36, 'data');
    v.setUint32(40, dataSize, true);

    let off = 44;
    for (let i = 0; i < len; i++) {
        for (let ch = 0; ch < numCh; ch++) {
            const s = Math.max(-1, Math.min(1, audioBuffer.getChannelData(ch)[i]));
            v.setInt16(off, s < 0 ? s * 32768 : s * 32767, true);
            off += 2;
        }
    }
    return new Blob([buf], { type: 'audio/wav' });
}

// ─── Window-attached: vcUseRecording ─────────────────────────────────────────

window.vcUseRecording = async function() {
    if (!vcRecordingBlob) return;
    const btn = document.getElementById('vc-use-rec-btn');
    btn.disabled = true;
    btn.textContent = '轉換中…';
    document.getElementById('vc-record-status').textContent = '正在轉換為 WAV 格式…';
    document.getElementById('vc-record-status').style.color = 'var(--text-secondary)';
    try {
        const wavBlob = await vcBlobToWav(vcRecordingBlob);
        studioSelectedCloneFile = new File([wavBlob], 'recording.wav', { type: 'audio/wav' });
        document.getElementById('studio-upload-clone-btn').disabled = false;
        document.getElementById('vc-record-status').textContent = '✓ 已選取錄音（WAV），點擊「上傳並取得 File ID」繼續';
        document.getElementById('vc-record-status').style.color = 'var(--vc-accent)';
    } catch (e) {
        document.getElementById('vc-record-status').textContent = '轉換失敗：' + e.message;
        document.getElementById('vc-record-status').style.color = '#ff6b6b';
    } finally {
        btn.disabled = false;
        btn.textContent = '使用此錄音';
    }
};

// ─── Init ────────────────────────────────────────────────────────────────────

export function init() {
    const studioCloneFileInput = document.getElementById('studio-clone-file-input');
    const studioUploadZone = document.getElementById('studio-upload-zone');
    const studioUploadLabel = document.getElementById('studio-upload-label');
    const studioUploadBtn = document.getElementById('studio-upload-clone-btn');

    // File input change
    studioCloneFileInput.addEventListener('change', () => {
        const file = studioCloneFileInput.files[0];
        if (file) {
            studioSelectedCloneFile = file;
            studioUploadLabel.textContent = `已選擇：${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
            studioUploadBtn.disabled = false;
        }
    });

    // Drag and drop on upload zone
    studioUploadZone.addEventListener('dragover', (e) => { e.preventDefault(); studioUploadZone.classList.add('dragover'); });
    studioUploadZone.addEventListener('dragleave', () => studioUploadZone.classList.remove('dragover'));
    studioUploadZone.addEventListener('drop', (e) => {
        e.preventDefault();
        studioUploadZone.classList.remove('dragover');
        const file = e.dataTransfer.files[0];
        if (file) {
            studioSelectedCloneFile = file;
            studioUploadLabel.textContent = `已選擇：${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`;
            studioUploadBtn.disabled = false;
        }
    });

    // Upload button click
    studioUploadBtn.addEventListener('click', async () => {
        if (!studioSelectedCloneFile) { alert('請先選擇音頻檔案'); return; }

        const studioUploadSpinner = document.getElementById('studio-upload-spinner');
        const studioUploadBtnText = document.getElementById('studio-upload-btn-text');
        const studioFileIdResult = document.getElementById('studio-file-id-result');
        const studioClonedFileId = document.getElementById('studio-cloned-file-id');
        const studioUseVoiceBtn = document.getElementById('studio-use-voice-btn');
        const studioCreateBtn = document.getElementById('studio-create-clone-btn');
        const studioCreateSpinner = document.getElementById('studio-create-spinner');
        const studioCreateBtnText = document.getElementById('studio-create-btn-text');
        const vcStatus = document.getElementById('vc-status');

        studioUploadBtn.disabled = true;
        studioUploadSpinner.style.display = 'inline-block';
        studioUploadBtnText.textContent = '上傳中...';
        studioFileIdResult.style.display = 'none';
        studioUseVoiceBtn.style.display = 'none';

        try {
            const formData = new FormData();
            formData.append('purpose', 'voice_clone');
            formData.append('file', studioSelectedCloneFile);

            const { data: result } = await callMinimax({
                officialPath: '/files/upload',
                dmxapiPath: '/files/upload',
                body: formData,
            });

            if (!result.file || !result.file.file_id) throw new Error('未取得 File ID');

            const fileId = result.file.file_id.toString();
            studioClonedFileId.textContent = fileId;
            studioFileIdResult.style.display = 'block';
            document.getElementById('studio-clone-step2').style.display = 'block';
            studioCreateBtn.style.display = 'block';
            studioUseVoiceBtn.style.display = 'none';
            document.getElementById('studio-clone-demo-area').style.display = 'none';
            vcStatus.textContent = '步驟 1 完成，請填寫聲音名稱並點擊建立。';
            vcStatus.style.color = 'var(--vc-accent)';

            studioCreateBtn.onclick = async () => {
                const voiceIdName = document.getElementById('studio-clone-voice-id-name').value.trim();
                if (!voiceIdName) { alert('請填寫聲音名稱'); return; }
                if (!/^[a-zA-Z][a-zA-Z0-9_]{7,255}$/.test(voiceIdName)) {
                    alert('聲音名稱須以英文字母開頭，僅限英數字與底線，且 8~256 字元'); return;
                }

                studioCreateBtn.disabled = true;
                studioCreateSpinner.style.display = 'inline-block';
                studioCreateBtnText.textContent = '建立中...';

                try {
                    const model = document.getElementById('vc-model').value;
                    const providerId = getCurrentProvider();
                    let cloneBody;
                    if (providerId === 'dmxapi') {
                        cloneBody = {
                            model: 'minimax-clone-lastversion',
                            input: [parseInt(fileId)],
                            voice_id: voiceIdName,
                            need_noise_reduction: false,
                            need_volume_normalization: false,
                        };
                    } else {
                        cloneBody = {
                            file_id: parseInt(fileId),
                            voice_id: voiceIdName,
                            text: '你好，這是我的聲音複製測試。',
                            model,
                        };
                    }

                    const { data: cloneOuter } = await callMinimax({
                        officialPath: '/voice_clone',
                        dmxapiPath: '/responses',
                        body: cloneBody,
                    });
                    console.debug('[voice_clone] raw response:', cloneOuter);

                    const cloneResult = (cloneOuter && cloneOuter.data && typeof cloneOuter.data === 'object')
                        ? { ...cloneOuter.data, ...(cloneOuter.demo_audio ? { demo_audio: cloneOuter.demo_audio } : {}) }
                        : (cloneOuter || {});
                    const demoAudio = cloneResult.demo_audio || (cloneOuter && cloneOuter.demo_audio);

                    if (demoAudio) {
                        document.getElementById('studio-clone-demo-audio').src = demoAudio;
                        document.getElementById('studio-clone-demo-area').style.display = 'block';
                    }

                    studioUseVoiceBtn.onclick = () => {
                        state.ttsVoiceSelect.value = 'custom';
                        state.ttsCustomVoice.style.display = 'block';
                        state.ttsCustomVoice.value = voiceIdName;
                        switchTab('tts');
                    };
                    studioUseVoiceBtn.style.display = 'block';
                    vcStatus.textContent = `建立成功！Voice ID：${voiceIdName}`;
                    vcStatus.style.color = '#51cf66';

                } catch (err) {
                    vcStatus.textContent = '建立失敗：' + err.message;
                    vcStatus.style.color = '#ff6b6b';
                } finally {
                    studioCreateBtn.disabled = false;
                    studioCreateSpinner.style.display = 'none';
                    studioCreateBtnText.textContent = '建立複製聲音';
                }
            };

        } catch (error) {
            const vcStatus = document.getElementById('vc-status');
            vcStatus.textContent = '上傳失敗：' + error.message;
            vcStatus.style.color = '#ff6b6b';
        } finally {
            studioUploadBtn.disabled = false;
            document.getElementById('studio-upload-spinner').style.display = 'none';
            document.getElementById('studio-upload-btn-text').textContent = '上傳並取得 File ID';
        }
    });
}
