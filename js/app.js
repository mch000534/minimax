// app.js — Main entry point for MiniMax AI Studio SPA
import { init as initShared } from './shared.js';
import { init as initTts } from './tts.js';
import { init as initMusic } from './music.js';
import { init as initVoiceClone } from './voice-clone.js';
import { init as initVoiceDesign } from './voice-design.js';
import { init as initVoiceManagement } from './voice-management.js';
import { init as initHistory } from './history.js';
import { init as initDialog } from './dialog.js';
import { init as initCantonese } from './cantonese.js';
import { init as initSubtitle } from './subtitle.js';

// Initialize all modules in order
// shared.js must come first (sets up API key, window.switchTab, etc.)
// history.js must come before modules that call historySave
// cantonese.js before tts.js so the conversion button handler is ready
initShared();
initHistory();
initCantonese();
initTts();
initMusic();
initVoiceClone();
initVoiceDesign();
initVoiceManagement();
initDialog();
initSubtitle();
