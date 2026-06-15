/**
 * app.js - Dominius Web V8 Chat Logic (Flat)
 * - API: https://dominius-api.onrender.com/chat exactly
 * - Debug log for URL
 * - Timeout 28s
 * - Better error messages for 404/500
 * - Improved thinking indicator
 * - Voice maintained
 */

const API_URL = 'https://dominius-api.onrender.com/chat';

let isListening = false;
let recognition = null;

console.log(`[Dominius] Using API URL: ${API_URL}`);

document.addEventListener('DOMContentLoaded', () => {
  initChatUI();
  initVoice();
  initUTCClock();

  setTimeout(() => {
    updateFMCScreen('SYSTEM', 'DOMINIUS ONLINE\nORBITAL COMMS READY\nENTER QUERY');
  }, 800);
});

function initUTCClock() {
  const clockEl = document.getElementById('utc-clock');
  if (!clockEl) return;
  setInterval(() => {
    const now = new Date();
    // Proper UTC time
    const hours = String(now.getUTCHours()).padStart(2, '0');
    const minutes = String(now.getUTCMinutes()).padStart(2, '0');
    const seconds = String(now.getUTCSeconds()).padStart(2, '0');
    clockEl.textContent = `UTC ${hours}:${minutes}:${seconds}`;
  }, 1000);
}

function initChatUI() {
  const input = document.getElementById('message-input');
  const sendBtn = document.getElementById('send-btn');

  if (sendBtn) sendBtn.addEventListener('click', sendMessage);

  if (input) {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        sendMessage();
      }
    });
  }
}

async function sendMessage() {
  const input = document.getElementById('message-input');
  const text = input.value.trim();
  if (!text) return;

  updateFMCScreen('USER', text);
  input.value = '';

  showThinkingIndicator();

  try {
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 28000);

    const res = await fetch(API_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text }),
      signal: controller.signal
    });

    clearTimeout(timeoutId);

    if (!res.ok) {
      let errMsg = `API error: ${res.status}`;
      if (res.status === 404) errMsg = 'Chat endpoint not found (404). Check backend deployment.';
      if (res.status === 500) errMsg = 'Backend server error (500). Grok may be temporarily unavailable.';
      throw new Error(errMsg);
    }

    const data = await res.json();
    const response = data.botResponse || 'No response from orbital systems.';

    removeThinkingIndicator();
    updateFMCScreen('DOMINIUS', response);

    // Speak the response with professional deep voice
    speak(response);

  } catch (err) {
    removeThinkingIndicator();
    let userMsg = 'Connection issue with the station. Please retry.';

    if (err.name === 'AbortError') {
      userMsg = 'Request timed out (28s). Try again.';
    } else if (err.message.includes('404')) {
      userMsg = 'Chat service not found. Backend may need redeploy.';
    } else if (err.message.includes('500')) {
      userMsg = 'Server error on backend. Please try again later.';
    }

    console.error(`[Dominius] Chat error for ${API_URL}:`, err.message);
    updateFMCScreen('ERROR', userMsg);
  }
}

function updateFMCScreen(label, content) {
  const screen = document.getElementById('fmc-screen');
  if (!screen) return;

  // Allow longer text, no hard limit on lines
  const safe = content.substring(0, 1000); // Allow longer responses
  const lines = safe.split('\n');

  let html = `<div style="color:#22c55e; font-weight:bold; margin-bottom:3px; font-size:10px;">${label}</div>`;
  lines.forEach(line => {
    // Allow wrapping and scrolling for long text
    html += `<div style="min-height:13px; white-space: pre-wrap; word-break: break-word; font-size:11px;">${line}</div>`;
  });

  screen.innerHTML = html;
  // Scroll to bottom if long
  screen.scrollTop = screen.scrollHeight;
}

function showThinkingIndicator() {
  const screen = document.getElementById('fmc-screen');
  if (!screen) return;

  screen.innerHTML = `
    <div style="color:#22c55e; font-weight:bold; margin-bottom:4px; font-size:10px;">DOMINIUS</div>
    <div style="color:#64748b; font-size:11px; display:flex; align-items:center; gap:6px;">
      <span>Dominius está pensando...</span>
      <span style="display:inline-block; width:6px; height:6px; background:#67f6ff; border-radius:50%; animation: pulse 1.2s infinite;"></span>
    </div>
  `;
}

function removeThinkingIndicator() {
  // overwritten by next updateFMCScreen
}

function initVoice() {
  const micBtn = document.getElementById('mic-btn');
  const indicator = document.getElementById('mic-indicator');

  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    if (micBtn) micBtn.style.opacity = '0.4';
    return;
  }

  recognition = new SpeechRecognition();
  recognition.lang = 'es-MX';
  recognition.continuous = false;

  if (micBtn) {
    micBtn.addEventListener('click', () => {
      if (isListening) {
        recognition.stop();
        return;
      }
      recognition.start();
      isListening = true;
      micBtn.classList.add('!bg-orange-500', '!text-white');
      if (indicator) indicator.classList.remove('hidden');
      const screen = document.getElementById('fmc-screen');
      if (screen) screen.innerHTML = `<div style="color:#f97316;">LISTENING...</div>`;
    });
  }

  recognition.onresult = (event) => {
    const transcript = event.results[0][0].transcript.trim();
    if (transcript) {
      const input = document.getElementById('message-input');
      if (input) input.value = transcript;
      sendMessage();
    }
    stopVoice(micBtn, indicator);
  };

  recognition.onend = () => stopVoice(micBtn, indicator);
}

function stopVoice(micBtn, indicator) {
  isListening = false;
  if (micBtn) micBtn.classList.remove('!bg-orange-500', '!text-white');
  if (indicator) indicator.classList.add('hidden');
}

let dominiusVoice = null;

function initVoices() {
  function selectBestVoice() {
    const voices = window.speechSynthesis.getVoices();
    
    // Prioritize natural Spanish Latino voices (es-MX preferred for Latin American)
    // Look for Google, Microsoft, or high quality natural voices
    dominiusVoice = voices.find(v => 
      (v.lang === 'es-MX' || v.lang === 'es-ES' || v.lang.startsWith('es')) &&
      (v.name.toLowerCase().includes('google') || 
       v.name.toLowerCase().includes('microsoft') ||
       v.name.toLowerCase().includes('sabina') ||
       v.name.toLowerCase().includes('monica') ||
       v.name.toLowerCase().includes('español') ||
       v.name.toLowerCase().includes('spanish') ||
       v.name.toLowerCase().includes('male'))
    ) || 
    voices.find(v => v.lang.startsWith('es')) || 
    voices.find(v => v.lang.includes('es')) ||
    voices[0];

    if (dominiusVoice) {
      console.log(`[Dominius Voice] Selected: ${dominiusVoice.name} (${dominiusVoice.lang})`);
    } else {
      console.warn('[Dominius Voice] No Spanish voice found, using browser default.');
    }
  }

  // Try to select immediately
  selectBestVoice();

  // CRITICAL: Wait for voices to load (required in Chrome/Edge etc.)
  if (window.speechSynthesis.onvoiceschanged !== undefined) {
    window.speechSynthesis.onvoiceschanged = selectBestVoice;
  }

  // Additional fallback after delay
  setTimeout(selectBestVoice, 1500);
}

function speak(text) {
  if (!('speechSynthesis' in window)) {
    console.warn('Speech synthesis not supported');
    return;
  }

  const utterance = new SpeechSynthesisUtterance(text);
  
  // Force Spanish (MX or ES for Latin American feel)
  utterance.lang = 'es-MX';
  
  // Professional deep NASA radio announcer params (grave, clear, authoritative, natural Spanish Latino)
  utterance.rate = 0.96;   // Deliberate and clear (within 0.95-1.05 for natural)
  utterance.pitch = 0.80;  // Deep and grave for authority (lower pitch = deeper male voice)
  utterance.volume = 0.98; // Strong presence

  if (dominiusVoice) {
    utterance.voice = dominiusVoice;
    utterance.lang = dominiusVoice.lang;
  }

  console.log(`[Dominius Voice] Speaking using: ${utterance.voice ? utterance.voice.name : 'default'} | lang: ${utterance.lang} | rate:${utterance.rate} pitch:${utterance.pitch}`);

  window.speechSynthesis.speak(utterance);
}

// Initialize voices properly
if ('speechSynthesis' in window) {
  initVoices();
}

window.DominiusV8 = { sendMessage: () => { const i = document.getElementById('message-input'); if(i) sendMessage(); } };

// Load voices for speech synthesis (some browsers need this)
if ('speechSynthesis' in window) {
  window.speechSynthesis.onvoiceschanged = () => {
    // voices loaded
  };
}