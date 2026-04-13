/**
 * AURA AI — App Controller
 * Fully functional AI chat application
 * Supports OpenAI-compatible APIs (OpenAI, Groq, Gemini, custom)
 */

/* ============================================
   STATE
   ============================================ */
const AppState = {
  currentScreen: 'home',
  previousScreen: null,
  selectedModel: {
    name: 'GPT-4o',
    endpoint: 'https://api.openai.com/v1/chat/completions',
    modelName: 'gpt-4o',
    provider: 'openai'
  },
  apiKey: '',
  customBaseUrl: '',
  conversations: {},  // { id: { title, messages, timestamp } }
  activeConversationId: null,
  settings: {
    darkMode: false,
    notifications: true,
    temperature: 0.7,
    maxTokens: 1024,
    responseStyle: 'balanced',
    name: 'Aura User',
    email: 'user@aura.ai'
  },
  voice: {
    isListening: false,
    recognition: null,
    synthesis: null,
    timerInterval: null,
    timerSeconds: 0,
    transcript: ''
  }
};

/* ============================================
   INIT
   ============================================ */
document.addEventListener('DOMContentLoaded', () => {
  loadFromStorage();
  applySettings();
  bindAllEvents();
  updateApiStatus();
  renderHistory();
  updateProfileUI();
  showScreen('home');
});

/* ============================================
   STORAGE
   ============================================ */
function saveToStorage() {
  try {
    // Never store api key in plaintext logs — only localStorage
    const data = {
      settings: AppState.settings,
      conversations: AppState.conversations,
      selectedModelProvider: AppState.selectedModel.provider,
      customBaseUrl: AppState.customBaseUrl
    };
    localStorage.setItem('aura_ai_data', JSON.stringify(data));

    if (AppState.apiKey) {
      localStorage.setItem('aura_ai_key', AppState.apiKey);
    } else {
      localStorage.removeItem('aura_ai_key');
    }
  } catch (e) {
    console.warn('Storage write failed:', e.message);
  }
}

function loadFromStorage() {
  try {
    const raw = localStorage.getItem('aura_ai_data');
    if (raw) {
      const data = JSON.parse(raw);
      if (data.settings) Object.assign(AppState.settings, data.settings);
      if (data.conversations) AppState.conversations = data.conversations;
      if (data.customBaseUrl) AppState.customBaseUrl = data.customBaseUrl;

      // Restore selected model
      if (data.selectedModelProvider) {
        const card = document.querySelector(`.model-card[data-model="${data.selectedModelProvider}"]`);
        if (card) selectModel(card);
      }
    }

    const key = localStorage.getItem('aura_ai_key');
    if (key) AppState.apiKey = key;
  } catch (e) {
    console.warn('Storage read failed:', e.message);
  }
}

/* ============================================
   SCREEN NAVIGATION
   ============================================ */
function showScreen(name) {
  const prev = document.getElementById(`screen${capitalize(AppState.currentScreen)}`);
  const next = document.getElementById(`screen${capitalize(name)}`);
  if (!next) return;

  if (prev && prev !== next) {
    prev.classList.add('slide-out');
    setTimeout(() => {
      prev.classList.remove('active', 'slide-out');
    }, 300);
  }

  AppState.previousScreen = AppState.currentScreen;
  AppState.currentScreen = name;
  next.classList.add('active');

  // Update sidebar nav
  document.querySelectorAll('.sidebar-nav-item').forEach(b => {
    b.classList.toggle('active', b.dataset.screen === name);
  });
}

function goBack() {
  if (AppState.previousScreen && AppState.previousScreen !== AppState.currentScreen) {
    showScreen(AppState.previousScreen);
  } else {
    showScreen('home');
  }
}

function capitalize(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}

/* ============================================
   SIDEBAR
   ============================================ */
function openSidebar() {
  document.getElementById('sidebar').classList.add('open');
  document.getElementById('sidebarOverlay').classList.add('active');
}

function closeSidebar() {
  document.getElementById('sidebar').classList.remove('open');
  document.getElementById('sidebarOverlay').classList.remove('active');
}

/* ============================================
   APPLY SETTINGS
   ============================================ */
function applySettings() {
  // Dark mode
  document.documentElement.setAttribute('data-theme', AppState.settings.darkMode ? 'dark' : '');

  // Sliders
  const tempSlider = document.getElementById('tempSlider');
  const tokenSlider = document.getElementById('tokenSlider');
  if (tempSlider) { tempSlider.value = AppState.settings.temperature; updateTempBadge(); }
  if (tokenSlider) { tokenSlider.value = AppState.settings.maxTokens; updateTokenBadge(); }

  // Toggles
  const darkToggle = document.getElementById('darkModeToggle');
  const notifToggle = document.getElementById('notifToggle');
  if (darkToggle) darkToggle.classList.toggle('active', AppState.settings.darkMode);
  if (notifToggle) notifToggle.classList.toggle('active', AppState.settings.notifications);

  // Response style
  document.querySelectorAll('.style-opt').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.style === AppState.settings.responseStyle);
  });

  // Inputs
  const nameInput = document.getElementById('settingsName');
  const emailInput = document.getElementById('settingsEmail');
  if (nameInput) nameInput.value = AppState.settings.name;
  if (emailInput) emailInput.value = AppState.settings.email;

  // API key input (masked display)
  const apiInput = document.getElementById('apiKeyInput');
  if (apiInput && AppState.apiKey) apiInput.value = AppState.apiKey;

  const customUrlInput = document.getElementById('customBaseUrl');
  if (customUrlInput && AppState.customBaseUrl) customUrlInput.value = AppState.customBaseUrl;
}

function updateProfileUI() {
  const initial = (AppState.settings.name || 'A').charAt(0).toUpperCase();
  ['headerAvatarInitial', 'sidebarAvatarInitial', 'settingsAvatarInitial'].forEach(id => {
    const el = document.getElementById(id);
    if (el) el.textContent = initial;
  });

  setTextSafe('greetingName', AppState.settings.name.split(' ')[0] || 'there');
  setTextSafe('sidebarName', AppState.settings.name);
  setTextSafe('sidebarEmail', AppState.settings.email);
  setTextSafe('settingsAvatarName', AppState.settings.name);
  setTextSafe('settingsAvatarEmail', AppState.settings.email);
}

function setTextSafe(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function updateTempBadge() {
  const badge = document.getElementById('tempBadge');
  const slider = document.getElementById('tempSlider');
  if (badge && slider) badge.textContent = parseFloat(slider.value).toFixed(1);
}

function updateTokenBadge() {
  const badge = document.getElementById('tokenBadge');
  const slider = document.getElementById('tokenSlider');
  if (badge && slider) badge.textContent = parseInt(slider.value);
}

/* ============================================
   MODEL SELECTION
   ============================================ */
function selectModel(card) {
  document.querySelectorAll('.model-card').forEach(c => c.classList.remove('selected'));
  card.classList.add('selected');
  AppState.selectedModel = {
    name: card.querySelector('.model-card-name').textContent,
    endpoint: card.dataset.endpoint,
    modelName: card.dataset.modelName,
    provider: card.dataset.model
  };
  updateChatModelIndicator();
}

function updateChatModelIndicator() {
  setTextSafe('chatModelName', AppState.selectedModel.name);
}

/* ============================================
   CONVERSATIONS
   ============================================ */
function createConversation() {
  const id = 'conv_' + Date.now();
  AppState.conversations[id] = {
    id,
    title: 'New Chat',
    messages: [],
    model: AppState.selectedModel.name,
    timestamp: Date.now()
  };
  AppState.activeConversationId = id;
  return id;
}

function getActiveConversation() {
  return AppState.conversations[AppState.activeConversationId];
}

function updateConversationTitle(id, firstMessage) {
  if (!AppState.conversations[id]) return;
  const title = firstMessage.length > 40
    ? firstMessage.substring(0, 40) + '...'
    : firstMessage;
  AppState.conversations[id].title = title;
}

function openChatScreen(convId) {
  AppState.activeConversationId = convId || createConversation();
  const conv = getActiveConversation();

  // Clear and render messages
  const container = document.getElementById('chatMessages');
  container.innerHTML = '';

  if (conv.messages.length === 0) {
    container.innerHTML = `
      <div class="chat-welcome">
        <div class="chat-welcome-icon">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>
        </div>
        <p class="chat-welcome-text">Ready to assist you. Send a message to begin.</p>
      </div>`;
  } else {
    conv.messages.forEach(msg => renderMessage(msg.role, msg.content, false));
  }

  updateChatModelIndicator();
  showScreen('chat');
  setTimeout(() => {
    document.getElementById('chatInput').focus();
    scrollChatToBottom();
  }, 320);
}

/* ============================================
   HISTORY RENDERING
   ============================================ */
function renderHistory() {
  const list = document.getElementById('historyList');
  const empty = document.getElementById('historyEmpty');
  if (!list || !empty) return;

  const convs = Object.values(AppState.conversations).sort((a, b) => b.timestamp - a.timestamp);

  if (convs.length === 0) {
    empty.style.display = 'flex';
    list.innerHTML = '';
    return;
  }

  empty.style.display = 'none';
  list.innerHTML = '';

  convs.forEach(conv => {
    const item = document.createElement('div');
    item.className = 'history-item';
    const date = new Date(conv.timestamp);
    const timeStr = date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });

    item.innerHTML = `
      <div class="history-item-text">
        <p class="history-item-title">${escapeHtml(conv.title)}</p>
        <p class="history-item-meta">${conv.model || 'AI'} · ${timeStr}</p>
      </div>
      <div class="history-item-arrow">
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18l6-6-6-6"/></svg>
      </div>`;

    item.addEventListener('click', () => {
      closeSidebar();
      openChatScreen(conv.id);
    });
    list.appendChild(item);
  });
}

/* ============================================
   AI API CALL
   ============================================ */
async function sendMessage(inputText) {
  const text = inputText.trim();
  if (!text) return;

  // Validate API key
  if (!AppState.apiKey) {
    showToast('No API key configured. Go to API Config.');
    showScreen('apiconfig');
    return;
  }

  // Ensure active conversation
  if (!AppState.activeConversationId || !AppState.conversations[AppState.activeConversationId]) {
    createConversation();
  }

  const conv = getActiveConversation();

  // Update title from first message
  if (conv.messages.length === 0) {
    updateConversationTitle(conv.id, text);
  }

  // Add user message to state and UI
  conv.messages.push({ role: 'user', content: text });
  conv.timestamp = Date.now();

  // Clear welcome screen
  const welcomeEl = document.querySelector('.chat-welcome');
  if (welcomeEl) welcomeEl.remove();

  renderMessage('user', text, true);

  // Show typing indicator
  const typingEl = document.getElementById('typingIndicator');
  typingEl.style.display = 'block';
  scrollChatToBottom();

  try {
    const aiResponse = await callAiApi(conv.messages);

    typingEl.style.display = 'none';
    conv.messages.push({ role: 'assistant', content: aiResponse });
    conv.timestamp = Date.now();

    renderMessage('ai', aiResponse, true);
    saveToStorage();
    renderHistory();
  } catch (err) {
    typingEl.style.display = 'none';
    handleApiError(err);
  }
}

async function callAiApi(messages) {
  const endpoint = getActiveEndpoint();
  const apiKey = AppState.apiKey;

  const systemPrompt = getSystemPrompt();

  const body = {
    model: AppState.selectedModel.modelName,
    messages: systemPrompt
      ? [{ role: 'system', content: systemPrompt }, ...messages]
      : messages,
    temperature: AppState.settings.temperature,
    max_tokens: AppState.settings.maxTokens
  };

  const response = await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${apiKey}`,
      ...(AppState.selectedModel.provider === 'anthropic' && {
        'x-api-key': apiKey,
        'anthropic-version': '2023-06-01'
      })
    },
    body: JSON.stringify(body)
  });

  if (!response.ok) {
    const errData = await response.json().catch(() => ({}));
    const errMsg = errData?.error?.message || `HTTP ${response.status}`;

    if (response.status === 401 || response.status === 403) {
      throw new Error('AUTH_FAILED: ' + errMsg);
    } else if (response.status === 429) {
      throw new Error('RATE_LIMIT: ' + errMsg);
    } else {
      throw new Error('API_ERROR: ' + errMsg);
    }
  }

  const data = await response.json();

  // Handle OpenAI-compatible format
  if (data.choices?.[0]?.message?.content) {
    return data.choices[0].message.content;
  }

  // Handle Anthropic format
  if (data.content?.[0]?.text) {
    return data.content[0].text;
  }

  throw new Error('PARSE_ERROR: Unexpected response format');
}

function getActiveEndpoint() {
  // Custom base URL overrides model endpoint
  if (AppState.customBaseUrl) {
    return AppState.customBaseUrl.replace(/\/$/, '') + '/chat/completions';
  }
  return AppState.selectedModel.endpoint;
}

function getSystemPrompt() {
  const stylePrompts = {
    concise: 'Be concise. Give brief, direct answers. No unnecessary elaboration.',
    detailed: 'Provide thorough, comprehensive answers with context and examples.',
    balanced: 'Respond naturally and helpfully. Balance brevity with completeness.'
  };
  return stylePrompts[AppState.settings.responseStyle] || stylePrompts.balanced;
}

function handleApiError(err) {
  const message = err.message || '';
  let userMsg = 'Something went wrong. Please try again.';

  if (message.includes('AUTH_FAILED')) {
    userMsg = 'Invalid API key. Check your API Config.';
    showScreen('apiconfig');
  } else if (message.includes('RATE_LIMIT')) {
    userMsg = 'Rate limit reached. Wait a moment and retry.';
  } else if (message.includes('PARSE_ERROR')) {
    userMsg = 'Unexpected response from AI. Try again.';
  } else if (!navigator.onLine) {
    userMsg = 'No internet connection detected.';
  }

  showToast(userMsg);
  renderMessage('ai', 'Error: ' + userMsg, true);
}

/* ============================================
   MESSAGE RENDERING
   ============================================ */
function renderMessage(role, content, animate) {
  const container = document.getElementById('chatMessages');
  const row = document.createElement('div');
  row.className = `message-row ${role}`;
  if (!animate) row.style.animationDuration = '0s';

  const bubble = document.createElement('div');
  bubble.className = `message-bubble ${role}`;

  // Format content: code blocks
  bubble.innerHTML = formatMessageContent(content);

  row.appendChild(bubble);
  container.appendChild(row);
  scrollChatToBottom();
}

function formatMessageContent(text) {
  // Escape HTML first
  let escaped = escapeHtml(text);

  // Code blocks ```
  escaped = escaped.replace(/```([\s\S]*?)```/g, (_, code) => {
    return `<pre>${code.trim()}</pre>`;
  });

  // Inline code `
  escaped = escaped.replace(/`([^`]+)`/g, '<code>$1</code>');

  // Bold **text**
  escaped = escaped.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');

  // Italic *text*
  escaped = escaped.replace(/\*([^*]+)\*/g, '<em>$1</em>');

  // Line breaks
  escaped = escaped.replace(/\n/g, '<br>');

  return escaped;
}

function escapeHtml(text) {
  const d = document.createElement('div');
  d.textContent = text;
  return d.innerHTML;
}

function scrollChatToBottom() {
  const container = document.getElementById('chatMessages');
  requestAnimationFrame(() => {
    container.scrollTop = container.scrollHeight;
  });
}

/* ============================================
   VOICE SYSTEM
   ============================================ */
function initVoice() {
  const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (SpeechRec) {
    AppState.voice.recognition = new SpeechRec();
    AppState.voice.recognition.continuous = false;
    AppState.voice.recognition.interimResults = true;
    AppState.voice.recognition.lang = 'en-IN';

    AppState.voice.recognition.onresult = (event) => {
      let finalTranscript = '';
      let interimTranscript = '';

      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalTranscript += t;
        else interimTranscript += t;
      }

      const display = finalTranscript || interimTranscript;
      AppState.voice.transcript = finalTranscript || AppState.voice.transcript;
      setTextSafe('voiceTranscript', display);
    };

    AppState.voice.recognition.onend = () => {
      if (AppState.voice.isListening) {
        stopListening();
      }
    };

    AppState.voice.recognition.onerror = (e) => {
      stopListening();
      if (e.error !== 'no-speech') showToast('Voice error: ' + e.error);
    };
  }

  AppState.voice.synthesis = window.speechSynthesis || null;
}

function startVoiceScreen() {
  initVoice();
  AppState.voice.transcript = '';
  AppState.voice.isListening = false;
  AppState.voice.timerSeconds = 0;
  setTextSafe('voiceTranscript', '');
  setTextSafe('voiceAiResponse', '');
  setTextSafe('voiceStatusText', 'Tap to speak');
  setTextSafe('voiceTimer', '0:00');
  document.getElementById('voiceOrb').classList.remove('listening');
  showScreen('voice');
}

function toggleVoiceListening() {
  if (AppState.voice.isListening) {
    stopListening();
  } else {
    startListening();
  }
}

function startListening() {
  if (!AppState.voice.recognition) {
    showToast('Voice not supported on this browser.');
    return;
  }

  AppState.voice.isListening = true;
  AppState.voice.timerSeconds = 0;
  AppState.voice.transcript = '';
  setTextSafe('voiceTranscript', '');
  setTextSafe('voiceStatusText', 'Listening...');
  document.getElementById('voiceOrb').classList.add('listening');

  try {
    AppState.voice.recognition.start();
  } catch (e) {
    // Already started
  }

  // Timer
  AppState.voice.timerInterval = setInterval(() => {
    AppState.voice.timerSeconds++;
    const mins = Math.floor(AppState.voice.timerSeconds / 60);
    const secs = AppState.voice.timerSeconds % 60;
    setTextSafe('voiceTimer', `${mins}:${secs.toString().padStart(2, '0')}`);
  }, 1000);
}

function stopListening() {
  AppState.voice.isListening = false;
  clearInterval(AppState.voice.timerInterval);
  document.getElementById('voiceOrb').classList.remove('listening');
  setTextSafe('voiceStatusText', 'Processing...');

  try {
    AppState.voice.recognition.stop();
  } catch (e) {}
}

async function confirmVoiceMessage() {
  const text = AppState.voice.transcript.trim();
  if (!text) {
    showToast('Nothing was heard. Try speaking again.');
    setTextSafe('voiceStatusText', 'Tap to speak');
    return;
  }

  setTextSafe('voiceStatusText', 'Thinking...');
  setTextSafe('voiceAiResponse', '');

  if (!AppState.apiKey) {
    showToast('Configure API key first.');
    showScreen('apiconfig');
    return;
  }

  // Ensure conversation
  if (!AppState.activeConversationId || !AppState.conversations[AppState.activeConversationId]) {
    createConversation();
  }

  const conv = getActiveConversation();
  if (conv.messages.length === 0) updateConversationTitle(conv.id, text);
  conv.messages.push({ role: 'user', content: text });

  try {
    const aiResponse = await callAiApi(conv.messages);
    conv.messages.push({ role: 'assistant', content: aiResponse });
    conv.timestamp = Date.now();

    setTextSafe('voiceStatusText', 'Speaking...');
    setTextSafe('voiceAiResponse', aiResponse.substring(0, 120) + (aiResponse.length > 120 ? '...' : ''));

    speakText(aiResponse, () => {
      setTextSafe('voiceStatusText', 'Tap to speak');
      setTextSafe('voiceTranscript', '');
      AppState.voice.transcript = '';
    });

    saveToStorage();
    renderHistory();
  } catch (err) {
    handleApiError(err);
    setTextSafe('voiceStatusText', 'Tap to speak');
  }
}

function speakText(text, onEnd) {
  if (!AppState.voice.synthesis) {
    if (onEnd) onEnd();
    return;
  }

  window.speechSynthesis.cancel();

  // Clean text for speech
  const cleanText = text
    .replace(/```[\s\S]*?```/g, 'code block')
    .replace(/`[^`]+`/g, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/\*([^*]+)\*/g, '$1')
    .replace(/#{1,6}\s/g, '')
    .trim()
    .substring(0, 500);

  const utter = new SpeechSynthesisUtterance(cleanText);
  utter.lang = 'en-IN';
  utter.rate = 0.95;
  utter.pitch = 1.05;
  utter.onend = onEnd || null;
  utter.onerror = onEnd || null;

  window.speechSynthesis.speak(utter);
}

/* ============================================
   API CONFIG
   ============================================ */
function updateApiStatus() {
  const dot = document.getElementById('apiStatusDot');
  const text = document.getElementById('apiStatusText');
  if (!dot || !text) return;

  if (AppState.apiKey) {
    dot.classList.add('active');
    text.textContent = 'API connected and active';
  } else {
    dot.classList.remove('active');
    text.textContent = 'No API key configured';
  }
}

function saveApiConfig() {
  const keyInput = document.getElementById('apiKeyInput');
  const urlInput = document.getElementById('customBaseUrl');

  const key = keyInput.value.trim();
  const url = urlInput ? urlInput.value.trim() : '';

  if (!key) {
    showToast('Please enter an API key.');
    return;
  }

  AppState.apiKey = key;
  AppState.customBaseUrl = url;
  saveToStorage();
  updateApiStatus();
  showToast('API key saved and connected.');
}

function clearApiConfig() {
  AppState.apiKey = '';
  AppState.customBaseUrl = '';
  const keyInput = document.getElementById('apiKeyInput');
  const urlInput = document.getElementById('customBaseUrl');
  if (keyInput) keyInput.value = '';
  if (urlInput) urlInput.value = '';
  saveToStorage();
  updateApiStatus();
  showToast('API key removed.');
}

/* ============================================
   TOAST
   ============================================ */
let toastTimeout = null;
function showToast(message) {
  const toast = document.getElementById('toast');
  toast.textContent = message;
  toast.classList.add('show');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('show'), 3200);
}

/* ============================================
   EVENT BINDING
   ============================================ */
function bindAllEvents() {
  /* --- SIDEBAR --- */
  document.getElementById('avatarBtn').addEventListener('click', openSidebar);
  document.getElementById('sidebarOverlay').addEventListener('click', closeSidebar);

  document.querySelectorAll('.sidebar-nav-item').forEach(btn => {
    btn.addEventListener('click', () => {
      const screen = btn.dataset.screen;
      closeSidebar();
      showScreen(screen);
      if (screen === 'settings') applySettings();
      if (screen === 'apiconfig') updateApiStatus();
    });
  });

  document.getElementById('logoutBtn').addEventListener('click', () => {
    closeSidebar();
    // Clear session but keep settings
    AppState.conversations = {};
    AppState.activeConversationId = null;
    renderHistory();
    showScreen('home');
    showToast('Logged out successfully.');
    saveToStorage();
  });

  /* --- HOME --- */
  document.getElementById('homeSettingsBtn').addEventListener('click', () => showScreen('settings'));

  document.getElementById('startChatBtn').addEventListener('click', () => {
    createConversation();
    openChatScreen();
  });

  // Model card selection
  document.querySelectorAll('.model-card').forEach(card => {
    card.addEventListener('click', () => {
      selectModel(card);
      saveToStorage();
    });
  });

  // Home input — send on Enter or voice button
  const homeInput = document.getElementById('homeInput');
  homeInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const text = homeInput.value.trim();
      if (!text) return;
      homeInput.value = '';
      createConversation();
      openChatScreen(AppState.activeConversationId);
      setTimeout(() => sendMessage(text), 350);
    }
  });

  document.getElementById('homeVoiceBtn').addEventListener('click', () => {
    startVoiceScreen();
  });

  document.getElementById('homeAttachBtn').addEventListener('click', () => {
    showToast('File attachment coming soon.');
  });

  // Elite Tools
  document.getElementById('toolVoiceChat').addEventListener('click', startVoiceScreen);
  document.getElementById('toolImageGen').addEventListener('click', () => {
    showToast('Image Generator: Add DALL-E or Stability API key in config.');
  });
  document.getElementById('toolBrowsing').addEventListener('click', () => {
    showToast('Browsing Chat: Use a model with web browsing (e.g. Perplexity API).');
  });

  /* --- CHAT SCREEN --- */
  document.getElementById('chatBackBtn').addEventListener('click', () => {
    saveToStorage();
    renderHistory();
    showScreen('home');
  });

  document.getElementById('chatSettingsBtn').addEventListener('click', () => showScreen('settings'));

  document.getElementById('chatModelIndicator').addEventListener('click', () => {
    showScreen('home');
    showToast('Select a model from the home screen.');
  });

  const chatInput = document.getElementById('chatInput');
  chatInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      const text = chatInput.value.trim();
      if (!text) return;
      chatInput.value = '';
      sendMessage(text);
    }
  });

  document.getElementById('chatVoiceBtn').addEventListener('click', startVoiceScreen);

  document.getElementById('chatAttachBtn').addEventListener('click', () => {
    showToast('File attachment coming soon.');
  });

  document.getElementById('chatToolBtn').addEventListener('click', () => {
    showToast('Tool options coming soon.');
  });

  /* --- VOICE SCREEN --- */
  document.getElementById('voiceBackBtn').addEventListener('click', () => {
    stopListening();
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    goBack();
  });

  document.getElementById('voiceOrb').addEventListener('click', toggleVoiceListening);

  document.getElementById('voiceCancelBtn').addEventListener('click', () => {
    stopListening();
    AppState.voice.transcript = '';
    setTextSafe('voiceTranscript', '');
    setTextSafe('voiceStatusText', 'Tap to speak');
    setTextSafe('voiceTimer', '0:00');
    if (window.speechSynthesis) window.speechSynthesis.cancel();
  });

  document.getElementById('voiceConfirmBtn').addEventListener('click', () => {
    if (AppState.voice.isListening) stopListening();
    setTimeout(confirmVoiceMessage, 500);
  });

  /* --- SETTINGS --- */
  document.getElementById('settingsBackBtn').addEventListener('click', goBack);

  document.getElementById('darkModeToggle').addEventListener('click', () => {
    AppState.settings.darkMode = !AppState.settings.darkMode;
    document.getElementById('darkModeToggle').classList.toggle('active', AppState.settings.darkMode);
    document.documentElement.setAttribute('data-theme', AppState.settings.darkMode ? 'dark' : '');
    saveToStorage();
  });

  document.getElementById('notifToggle').addEventListener('click', () => {
    AppState.settings.notifications = !AppState.settings.notifications;
    document.getElementById('notifToggle').classList.toggle('active', AppState.settings.notifications);
    saveToStorage();
  });

  document.getElementById('tempSlider').addEventListener('input', () => {
    AppState.settings.temperature = parseFloat(document.getElementById('tempSlider').value);
    updateTempBadge();
  });

  document.getElementById('tempSlider').addEventListener('change', saveToStorage);

  document.getElementById('tokenSlider').addEventListener('input', () => {
    AppState.settings.maxTokens = parseInt(document.getElementById('tokenSlider').value);
    updateTokenBadge();
  });

  document.getElementById('tokenSlider').addEventListener('change', saveToStorage);

  document.querySelectorAll('.style-opt').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.style-opt').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      AppState.settings.responseStyle = btn.dataset.style;
      saveToStorage();
    });
  });

  document.getElementById('saveProfileBtn').addEventListener('click', () => {
    const name = document.getElementById('settingsName').value.trim();
    const email = document.getElementById('settingsEmail').value.trim();
    if (name) AppState.settings.name = name;
    if (email) AppState.settings.email = email;
    updateProfileUI();
    saveToStorage();
    showToast('Profile saved successfully.');
  });

  /* --- API CONFIG --- */
  document.getElementById('apiBackBtn').addEventListener('click', goBack);

  document.getElementById('saveApiBtn').addEventListener('click', saveApiConfig);

  document.getElementById('clearApiBtn').addEventListener('click', clearApiConfig);

  document.getElementById('apiEyeBtn').addEventListener('click', () => {
    const input = document.getElementById('apiKeyInput');
    const isPassword = input.type === 'password';
    input.type = isPassword ? 'text' : 'password';
    document.getElementById('apiEyeBtn').innerHTML = isPassword
      ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
      : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
  });

  // Enter key on home input to start chat
  homeInput.addEventListener('click', () => {
    if (!AppState.activeConversationId || !AppState.conversations[AppState.activeConversationId]) {
      createConversation();
      openChatScreen(AppState.activeConversationId);
    }
  });
}
