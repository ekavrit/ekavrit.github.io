(() => {
  "use strict";

  const PRIVACY_KEY = "ekavrit-ai-privacy-v1";
  const $ = id => document.getElementById(id);
  const view = $("aiAgentView");
  const tile = document.querySelector('[data-ai-agent-tile]');
  if (!view) return;

  const gate = $("aiLoginGate");
  const chat = $("aiChatArea");
  const messagesBox = $("aiMessages");
  const form = $("aiComposer");
  const input = $("aiInput");
  const sendButton = $("aiSend");
  const micButton = $("aiMic");
  const typing = $("aiTyping");
  const privacy = $("aiPrivacyNotice");
  const historySelect = $("aiHistorySelect");

  let currentChatId = "";
  let currentMessages = [];
  let currentUser = null;
  let nativeSpeech = null;
  let sending = false;

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, character => ({
      "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
    })[character]);
  }

  function inlineFormat(value) {
    let text = escapeHtml(value);
    text = text.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    text = text.replace(/\$(.+?)\$/g, '<code class="ai-math">$1</code>');
    text = text.replace(/\\\((.+?)\\\)/g, '<code class="ai-math">$1</code>');
    return text;
  }

  function formatReply(value) {
    const lines = String(value || "").split(/\r?\n/);
    const output = [];
    let inList = false;
    lines.forEach(line => {
      const trimmed = line.trim();
      const match = trimmed.match(/^[-*]\s+(.+)$/);
      if (match) {
        if (!inList) {
          output.push("<ul>");
          inList = true;
        }
        output.push("<li>" + inlineFormat(match[1]) + "</li>");
      } else {
        if (inList) {
          output.push("</ul>");
          inList = false;
        }
        if (trimmed) output.push("<p>" + inlineFormat(trimmed) + "</p>");
      }
    });
    if (inList) output.push("</ul>");
    return output.join("");
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function userName() {
    const user = window.taskoraCloud && window.taskoraCloud.getUser();
    return (user && (user.displayName || (user.email || "").split("@")[0])) || "there";
  }

  function greeting() {
    return "Hi " + userName() + "! What would you like to learn today?";
  }

  function appLanguage() {
    const selected = $("profileLanguage") && $("profileLanguage").value;
    return selected || localStorage.getItem("taskora-language") || "hi";
  }

  function voiceLanguage() {
    const language = appLanguage();
    return language === "ur" ? "ur-PK" : language === "en" ? "en-IN" : "hi-IN";
  }

  function addBubble(role, text) {
    const welcome = $("anuWelcome");
    if (welcome) welcome.hidden = true;
    const bubble = document.createElement("article");
    bubble.className = "ai-message ai-message-" + role;
    const label = document.createElement("span");
    label.className = "ai-message-label";
    label.textContent = role === "user" ? "You" : "Anu";
    const body = document.createElement("div");
    body.className = "ai-message-body";
    body.innerHTML = formatReply(text);
    bubble.append(label, body);
    messagesBox.append(bubble);
    const feed = $("anuChatScroll");
    if (feed) feed.scrollTop = feed.scrollHeight;
  }

  function renderMessages() {
    messagesBox.innerHTML = "";
    const welcome = $("anuWelcome");
    if (welcome) welcome.hidden = currentMessages.length > 0;
    if (currentMessages.length) {
      addBubble("assistant", greeting());
      currentMessages.forEach(message => addBubble(message.role === "user" ? "user" : "assistant", message.text));
    }
  }

  function setGate(signedIn) {
    gate.hidden = !!signedIn;
    chat.hidden = !signedIn;
    if (signedIn) {
      const status = $("status-text");
      if (status) status.textContent = "Online • EKAVRIT Study Assistant";
      currentUser = window.taskoraCloud && window.taskoraCloud.getUser();
      if (!currentChatId) loadLatestChat().catch(error => {
        console.error("Ananya chat history could not load:", error);
        showToast("Previous chats could not load. You can still start a new chat.");
      });
      showPrivacyIfNeeded();
      setupMicrophone();
    } else {
      const status = $("status-text");
      if (status) status.textContent = "EKAVRIT Study Assistant";
      currentUser = null;
      currentChatId = "";
      currentMessages = [];
      messagesBox.innerHTML = "";
      micButton.hidden = true;
    }
  }

  function showPrivacyIfNeeded() {
    let accepted = false;
    try {
      accepted = localStorage.getItem(PRIVACY_KEY) === "accepted";
    } catch (error) {
      console.warn("Privacy preference storage is unavailable:", error);
    }
    privacy.hidden = accepted;
  }

  function createChatId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : "chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  }

  async function loadLatestChat() {
    const api = window.taskoraCloud;
    if (!api || !api.getUser()) return;
    const chats = await api.getAiChats();
    historySelect.innerHTML = '<option value="">Recent chats</option>';
    chats.forEach(item => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = String(item.title || "Study chat").slice(0, 60);
      historySelect.append(option);
    });
    if (chats.length) {
      currentChatId = chats[0].id;
      currentMessages = Array.isArray(chats[0].messages) ? chats[0].messages : [];
      historySelect.value = currentChatId;
    } else {
      currentChatId = createChatId();
      currentMessages = [];
    }
    renderMessages();
  }

  async function openSavedChat(id) {
    if (!id) return;
    const chats = await window.taskoraCloud.getAiChats();
    const saved = chats.find(item => item.id === id);
    if (!saved) return;
    currentChatId = saved.id;
    currentMessages = Array.isArray(saved.messages) ? saved.messages : [];
    renderMessages();
  }

  async function saveCurrentChat() {
    const api = window.taskoraCloud;
    if (!api || !api.getUser()) throw new Error("Please log in to save your chat.");
    const firstQuestion = currentMessages.find(item => item.role === "user");
    const title = firstQuestion ? String(firstQuestion.text).slice(0, 60) : "New study chat";
    await api.saveAiChat(currentChatId, title, currentMessages);
    await refreshHistoryList();
  }

  async function refreshHistoryList() {
    const chats = await window.taskoraCloud.getAiChats();
    const selected = currentChatId;
    historySelect.innerHTML = '<option value="">Recent chats</option>';
    chats.forEach(item => {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = String(item.title || "Study chat").slice(0, 60);
      historySelect.append(option);
    });
    historySelect.value = selected;
  }

  function showTyping(show) {
    typing.hidden = !show;
    if (show) messagesBox.scrollTop = messagesBox.scrollHeight;
  }

  async function sendMessage(text) {
    const clean = String(text || "").trim();
    if (!clean || sending) return;
    const api = window.taskoraCloud;
    if (!api || !api.getUser()) {
      setGate(false);
      return;
    }
    if (!currentChatId) {
      currentChatId = createChatId();
      currentMessages = [];
      renderMessages();
    }
    if (clean.length > 1000) {
      showToast("Please keep each question under 1,000 characters.");
      return;
    }
    if (localStorage.getItem(PRIVACY_KEY) !== "accepted") {
      showPrivacyIfNeeded();
      return;
    }
    sending = true;
    sendButton.disabled = true;
    input.disabled = true;
    const userMessage = { role: "user", text: clean, createdAt: Date.now() };
    currentMessages.push(userMessage);
    addBubble("user", clean);
    input.value = "";
    showTyping(true);

    try {
      const reply = String(await api.askAI(currentMessages.slice(0, -1), clean, appLanguage()) || "").trim();
      if (!reply) throw new Error("Ananya could not prepare an answer. Please try again.");
      currentMessages.push({ role: "assistant", text: reply, createdAt: Date.now() });
      showTyping(false);
      addBubble("assistant", reply);
      try {
        await saveCurrentChat();
      } catch (saveError) {
        console.warn("Ananya answered, but chat history could not be saved:", saveError);
        showToast("Answer received. Chat history could not sync; check your connection.");
      }
    } catch (error) {
      showTyping(false);
      const message = error.name === "AbortError"
        ? "Ananya is taking longer than usual. Please try sending your question again."
        : error.code === "DAILY_LIMIT"
          ? "You have reached today's 30-message limit. Come back tomorrow and Ananya will be ready to help."
          : (error.message || "Ananya is resting, please try again in a bit.");
      addBubble("assistant", message);
      if (error.code !== "DAILY_LIMIT") console.error("Ananya request failed:", error);
      try {
        currentMessages.push({ role: "assistant", text: message, createdAt: Date.now() });
        await saveCurrentChat();
      } catch (saveError) {
        console.warn("Ananya error message could not be saved:", saveError);
      }
    } finally {
      sending = false;
      sendButton.disabled = false;
      input.disabled = false;
      input.focus();
    }
  }

  async function setupMicrophone() {
    micButton.hidden = true;
    const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (isNative) {
      try {
        const module = await import("./ai-speech.bundle.js");
        nativeSpeech = module.SpeechRecognition;
        const result = await nativeSpeech.available();
        micButton.hidden = !result.available;
      } catch (error) {
        console.info("Native speech recognition is unavailable:", error);
        micButton.hidden = true;
      }
      return;
    }
    const BrowserSpeech = window.SpeechRecognition || window.webkitSpeechRecognition;
    micButton.hidden = !BrowserSpeech;
  }

  async function startMicrophone() {
    const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (isNative) {
      try {
        if (!nativeSpeech) {
          const module = await import("./ai-speech.bundle.js");
          nativeSpeech = module.SpeechRecognition;
        }
        const permission = await nativeSpeech.requestPermissions();
        if (permission.speechRecognition !== "granted") {
          showToast("Please allow microphone permission to use voice input.");
          return;
        }
        const result = await nativeSpeech.start({
          language: voiceLanguage(),
          maxResults: 1,
          popup: true,
          partialResults: false
        });
        const spoken = result && result.matches && result.matches[0];
        if (spoken) {
          input.value = (input.value ? input.value + " " : "") + spoken;
          input.focus();
        }
      } catch (error) {
        console.error("Native voice input failed:", error);
        showToast("Voice input is not available right now.");
      }
      return;
    }

    const BrowserSpeech = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!BrowserSpeech) {
      micButton.hidden = true;
      return;
    }
    const recognition = new BrowserSpeech();
    recognition.lang = voiceLanguage();
    recognition.maxAlternatives = 1;
    recognition.interimResults = false;
    recognition.onresult = event => {
      const spoken = event.results && event.results[0] && event.results[0][0] && event.results[0][0].transcript;
      if (spoken) input.value = (input.value ? input.value + " " : "") + spoken;
      input.focus();
    };
    recognition.onerror = () => showToast("Voice input could not hear you. Please try again.");
    recognition.start();
  }


  const mathToggle = $("anuMathToggle");
  const mathToolbar = $("anuMathToolbar");
  if (mathToggle && mathToolbar) {
    mathToggle.addEventListener("click", () => mathToolbar.classList.toggle("open"));
    mathToolbar.addEventListener("click", event => {
      const key = event.target.closest("[data-insert]");
      if (!key) return;
      const symbol = key.dataset.insert || "";
      const start = input.selectionStart, end = input.selectionEnd;
      input.value = input.value.slice(0,start) + symbol + input.value.slice(end);
      const cursor = start + (symbol === "√()" ? 2 : symbol.length);
      input.setSelectionRange(cursor,cursor);
      input.focus();
    });
  }
  input.addEventListener("input", () => {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight,110) + "px";
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage(input.value);
  });
  micButton.addEventListener("click", startMicrophone);
  $("aiNewChat").addEventListener("click", () => {
    currentChatId = createChatId();
    currentMessages = [];
    historySelect.value = "";
    renderMessages();
    input.focus();
  });
  $("aiClearHistory").addEventListener("click", async () => {
    if (!window.taskoraCloud || !window.taskoraCloud.getUser()) return;
    if (!window.confirm("Clear all your Ananya chat history? This cannot be undone.")) return;
    try {
      await window.taskoraCloud.clearAiChats();
      currentChatId = createChatId();
      currentMessages = [];
      await refreshHistoryList();
      renderMessages();
      showToast("Your chat history has been cleared.");
    } catch (error) {
      showToast("Chat history could not be cleared. Please try again.");
    }
  });
  historySelect.addEventListener("change", event => {
    openSavedChat(event.target.value).catch(error => {
      console.error("Saved Ananya chat could not open:", error);
      showToast("This chat could not be opened.");
    });
  });
  document.querySelectorAll("[data-ai-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      const prompt = button.dataset.aiPrompt || "";
      input.value = input.value ? prompt + ": " + input.value : prompt + ": ";
      input.focus();
    });
  });
  const anuSidebar = $("anuSidebar");
  const anuSidebarBackdrop = $("anuSidebarBackdrop");
  const anuMenuBtn = $("anuMenuBtn");
  const closeAnuSidebar = () => {
    if (anuSidebar) anuSidebar.classList.remove("open");
    if (anuSidebarBackdrop) anuSidebarBackdrop.classList.remove("open");
  };
  if (anuMenuBtn) anuMenuBtn.addEventListener("click", () => {
    if (anuSidebar) anuSidebar.classList.add("open");
    if (anuSidebarBackdrop) anuSidebarBackdrop.classList.add("open");
  });
  if (anuSidebarBackdrop) anuSidebarBackdrop.addEventListener("click", closeAnuSidebar);
  if (historySelect) historySelect.addEventListener("change", closeAnuSidebar);

  const headerNewChat = $("anuHeaderNewChat");
  if (headerNewChat) headerNewChat.addEventListener("click", () => $("aiNewChat").click());
  const picButton = $("aiPic");
  if (picButton) picButton.addEventListener("click", () => showToast("Photo question solving is not connected yet. You can type the question for now."));

  const anuThemeSelect = $("anuThemeSelect");
  if (anuThemeSelect) {
    const savedAnuTheme = localStorage.getItem("ekavrit-anu-theme") || "pastel";
    anuThemeSelect.value = savedAnuTheme;
    view.dataset.anuTheme = savedAnuTheme;
    anuThemeSelect.addEventListener("change", () => {
      view.dataset.anuTheme = anuThemeSelect.value;
      localStorage.setItem("ekavrit-anu-theme", anuThemeSelect.value);
    });
  }

  $("aiPrivacyAccept").addEventListener("click", () => {
    try {
      localStorage.setItem(PRIVACY_KEY, "accepted");
    } catch (error) {
      console.warn("Privacy preference could not be saved:", error);
    }
    privacy.hidden = true;
    input.focus();
  });
  $("aiLoginButton").addEventListener("click", () => window.dispatchEvent(new Event("taskora-open-login")));
  $("aiBackButton").addEventListener("click", () => {
    if (history.state && history.state.taskoraView === "aiAgentView") history.back();
    else {
      document.querySelectorAll(".view").forEach(item => item.classList.toggle("active", item.id === "dashboardView"));
    }
  });
  if (tile) tile.addEventListener("click", () => setGate(!!(window.taskoraCloud && window.taskoraCloud.getUser())));
  window.addEventListener("taskora-auth-state", event => {
    if (view.classList.contains("active")) setGate(!!event.detail && !!event.detail.signedIn);
  });
  window.addEventListener("taskora-cloud-loaded", () => {
    if (view.classList.contains("active") && window.taskoraCloud && window.taskoraCloud.getUser()) {
      setGate(true);
    }
  });
  window.addEventListener("taskora-theme-changed", () => {
    view.style.colorScheme = getComputedStyle(document.documentElement).colorScheme;
  });

  setGate(!!(window.taskoraCloud && window.taskoraCloud.getUser()));
})();
