(() => {
  "use strict";

  const PRIVACY_KEY = "ekavrit-ai-privacy-v1";
  const CHAT_STORAGE_KEY = "ekavrit_anu_chat_v1";
  const SESSIONS_STORAGE_KEY = "ekavrit_anu_sessions_v1";
  const ACTIVE_CHAT_KEY = "ekavrit_anu_active_chat_v1";
  const MAX_STORED_MESSAGES = 40;
  const MAX_LOCAL_SESSIONS = 30;
  const MAX_IMAGE_DIM = 1024;
  const JPEG_QUALITY = 0.8;
  const MAX_PROMPT_LENGTH = 1000;

  const $ = id => document.getElementById(id);
  const view = $("anu-ai-screen");
  const tile = document.querySelector("[data-ai-agent-tile]");
  if (!view) return;

  const chat = $("aiChatArea");
  const setupNotice = $("anuSetupNotice");
  const setupDetail = $("anuSetupDetail");
  const sampleMath = $("anuSampleMath");
  const feed = $("anuChatScroll");
  const welcome = $("anuWelcome");
  const messagesBox = $("aiMessages");
  const typing = $("aiTyping");
  const form = $("aiComposer");
  const input = $("aiInput");
  const sendButton = $("aiSend");
  const micButton = $("aiMic");
  const picButton = $("aiPic");
  const imageInput = $("anuImageInput");
  const attachPreview = $("anuAttachPreview");
  const attachThumb = $("anuAttachThumb");
  const attachName = $("anuAttachName");
  const attachSize = $("anuAttachSize");
  const attachRemove = $("anuAttachRemove");
  const mathToggle = $("anuMathToggle");
  const mathToolbar = $("anuMathToolbar");
  const privacy = $("aiPrivacyNotice");
  const historySelect = $("aiHistorySelect");
  const historyBtn = $("anuHistoryBtn");
  const historyBackdrop = $("anuHistoryBackdrop");
  const historyDrawer = $("anuHistoryDrawer");
  const historyClose = $("anuHistoryClose");
  const drawerNewChat = $("anuDrawerNewChat");
  const historyList = $("anuHistoryList");
  const drawerClearBtn = $("anuDrawerClearHistory");
  const historyConfirm = $("anuHistoryConfirm");
  const clearCancelBtn = $("anuClearCancel");
  const clearConfirmBtn = $("anuClearConfirm");
  const lightbox = $("anuLightbox");
  const lightboxImg = $("anuLightboxImg");
  const statusText = $("status-text");

  let currentChatId = "";
  let currentMessages = [];
  let cachedCloudChats = [];
  let localSessions = [];
  let pendingImage = null;
  let nativeSpeech = null;
  let browserRecognition = null;
  let isListening = false;
  let sending = false;

  const SAMPLE_MATH_TEXT =
    "Sample formula: quadratic equation $ax^2 + bx + c = 0$ has roots:\n\n$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$";

  function escapeHtml(value) {
    return String(value == null ? "" : value).replace(/[&<>"']/g, ch => ({
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;"
    })[ch]);
  }

  function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.textContent = message;
    toast.classList.add("show");
    window.setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function appLanguage() {
    const selected = $("profileLanguage") && $("profileLanguage").value;
    return selected || localStorage.getItem("taskora-language") || "hi";
  }

  function formatTimestamp(ts) {
    const date = new Date(Number(ts) || Date.now());
    try {
      return new Intl.DateTimeFormat("en-IN", { hour: "numeric", minute: "2-digit" }).format(date);
    } catch {
      return date.toTimeString().slice(0, 5);
    }
  }

  /* -------------------------------------------------------------------------
     1. Protected Markdown + KaTeX math rendering
     Protects fenced code blocks, inline code, and LaTeX blocks before escaping
     and lightweight Markdown formatting so _ and * inside equations never break.
     ------------------------------------------------------------------------- */
  function renderFormattedContent(targetEl, rawText, options = {}) {
    const renderMath = options.renderMath !== false;
    const text = String(rawText || "");
    const tokens = [];
    const stash = html => {
      const idx = tokens.length;
      tokens.push(html);
      return `@@ANU_TOKEN_${idx}@@`;
    };

    // 1. Fenced code blocks
    const blockIndices = new Set();
    let work = text.replace(/```([a-zA-Z0-9_-]*)\r?\n?([\s\S]*?)```/g, (_, _lang, code) => {
      const idx = tokens.length;
      blockIndices.add(idx);
      return stash(`<pre><code>${escapeHtml(code.replace(/\n$/, ""))}</code></pre>`);
    });

    // 2. Inline code spans
    work = work.replace(/`([^`\n]+)`/g, (_, code) => stash(`<code>${escapeHtml(code)}</code>`));

    // 3. Display & inline LaTeX math blocks (preserve raw delimiters escaped for KaTeX auto-render)
    work = work
      .replace(/\$\$[\s\S]+?\$\$/g, match => {
        blockIndices.add(tokens.length);
        return stash(escapeHtml(match));
      })
      .replace(/\\\[[\s\S]+?\\\]/g, match => {
        blockIndices.add(tokens.length);
        return stash(escapeHtml(match));
      })
      .replace(/\\\([\s\S]+?\\\)/g, match => stash(escapeHtml(match)))
      .replace(/(^|[^\\$])\$([^\n$]+?)\$/g, (_, prefix, inner) => `${prefix}${stash(escapeHtml("$" + inner + "$"))}`);

    // 4. Escape remaining prose
    work = escapeHtml(work);

    // 5. Lightweight Markdown: **bold**, bullet lines, and line breaks
    const lines = work.split(/\r?\n/);
    const htmlParts = [];
    let inList = false;
    const formatInline = line => line.replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>");
    const isStandaloneBlock = line => {
      const m = line.match(/^@@ANU_TOKEN_(\d+)@@$/);
      return !!m && blockIndices.has(Number(m[1]));
    };

    for (const rawLine of lines) {
      const trimmed = rawLine.trim();
      const bullet = trimmed.match(/^[-*]\s+(.+)$/);
      if (bullet) {
        if (!inList) {
          htmlParts.push("<ul>");
          inList = true;
        }
        htmlParts.push(`<li>${formatInline(bullet[1])}</li>`);
      } else {
        if (inList) {
          htmlParts.push("</ul>");
          inList = false;
        }
        if (isStandaloneBlock(trimmed)) {
          htmlParts.push(trimmed);
        } else if (trimmed) {
          htmlParts.push(`<p>${formatInline(rawLine)}</p>`);
        }
      }
    }
    if (inList) htmlParts.push("</ul>");

    let html = htmlParts.join("") || (text ? `<p>${formatInline(work)}</p>` : "");

    // 6. Restore protected tokens
    html = html.replace(/@@ANU_TOKEN_(\d+)@@/g, (_, idx) => tokens[Number(idx)] || "");
    targetEl.innerHTML = html;

    // 7. Run KaTeX auto-render once complete
    if (renderMath) runKatex(targetEl);
  }

  function runKatex(targetEl) {
    if (!targetEl || typeof window.renderMathInElement !== "function") return;
    try {
      window.renderMathInElement(targetEl, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false }
        ],
        throwOnError: false
      });
    } catch (error) {
      console.warn("KaTeX rendering skipped:", error);
    }
  }

  /* -------------------------------------------------------------------------
     2. localStorage persistence (latest 40 text messages, no base64 images)
     + multi-session archive (ekavrit_anu_sessions_v1) so every conversation
     stays saved in Chat History even offline or after New Chat.
     + strictly alternating user -> model sanitizer for Gemini startChat().
     ------------------------------------------------------------------------- */
  function normalizeMessages(messages) {
    return (Array.isArray(messages) ? messages : [])
      .map(item => {
        const text = String(item && item.text != null ? item.text : "").trim().slice(0, 4000);
        if (!text) return null;
        const entry = {
          role: item.role === "user" ? "user" : "model",
          text,
          timestamp: Number(item.createdAt || item.timestamp) || Date.now()
        };
        if (item.isError) entry.isError = true;
        return entry;
      })
      .filter(Boolean)
      .slice(-MAX_STORED_MESSAGES);
  }

  function sanitizeHistory(messages) {
    const clean = [];
    for (const item of Array.isArray(messages) ? messages : []) {
      if (item && item.isError) continue;
      const text = String(item && item.text != null ? item.text : "").trim();
      if (!text) continue;
      const role = item.role === "user" ? "user" : "model";
      const timestamp = Number(item.createdAt || item.timestamp) || Date.now();
      if (!clean.length && role === "model") continue;
      if (clean.length && clean[clean.length - 1].role === role) {
        clean[clean.length - 1] = { role, text, timestamp };
      } else {
        clean.push({ role, text, timestamp });
      }
    }
    while (clean.length && clean[clean.length - 1].role === "user") {
      clean.pop();
    }
    return clean.slice(-MAX_STORED_MESSAGES);
  }

  function getChatTitle(messages) {
    const firstUser = (Array.isArray(messages) ? messages : []).find(item => item.role === "user" && item.text);
    const raw = firstUser ? String(firstUser.text).replace(/\s+/g, " ").trim() : "Study chat";
    return raw.slice(0, 60) || "Study chat";
  }

  function getUpdatedAtMs(value) {
    if (typeof value === "number" && Number.isFinite(value)) return value;
    if (value && typeof value.toMillis === "function") return value.toMillis();
    if (value && typeof value.seconds === "number") return value.seconds * 1000;
    return 0;
  }

  function saveActiveChatId(id) {
    try {
      if (id) localStorage.setItem(ACTIVE_CHAT_KEY, String(id));
      else localStorage.removeItem(ACTIVE_CHAT_KEY);
    } catch {}
  }

  function loadActiveChatId() {
    try {
      return localStorage.getItem(ACTIVE_CHAT_KEY) || "";
    } catch {
      return "";
    }
  }

  function saveLocalHistory(messages) {
    try {
      const textOnly = normalizeMessages(messages).map(item => {
        const clean = { role: item.role, text: item.text, timestamp: item.timestamp };
        if (item.isError) clean.isError = true;
        return clean;
      });
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(textOnly));
    } catch (error) {
      console.warn("Could not save Anu chat history locally:", error);
    }
  }

  function loadLocalHistory() {
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return sanitizeHistory(parsed);
    } catch {
      return [];
    }
  }

  function loadRawLocalHistory() {
    try {
      const raw = localStorage.getItem(CHAT_STORAGE_KEY);
      if (!raw) return [];
      return normalizeMessages(JSON.parse(raw));
    } catch {
      return [];
    }
  }

  function saveLocalSessions() {
    try {
      const safe = localSessions
        .slice(0, MAX_LOCAL_SESSIONS)
        .map(item => ({
          id: String(item.id),
          title: String(item.title || "Study chat").slice(0, 60),
          messages: normalizeMessages(item.messages),
          updatedAt: Number(item.updatedAt) || Date.now(),
          synced: !!item.synced
        }))
        .filter(item => item.messages.length > 0);
      localSessions = safe;
      localStorage.setItem(SESSIONS_STORAGE_KEY, JSON.stringify(safe));
    } catch (error) {
      console.warn("Could not save Anu chat sessions locally:", error);
    }
  }

  function loadLocalSessions() {
    try {
      const raw = localStorage.getItem(SESSIONS_STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(item => ({
          id: String(item?.id || ""),
          title: String(item?.title || getChatTitle(item?.messages)).slice(0, 60),
          messages: normalizeMessages(item?.messages),
          updatedAt: Number(item?.updatedAt) || 0,
          synced: !!item?.synced
        }))
        .filter(item => item.id && item.messages.length > 0)
        .sort((a, b) => b.updatedAt - a.updatedAt)
        .slice(0, MAX_LOCAL_SESSIONS);
    } catch {
      return [];
    }
  }

  function upsertLocalSession(id, messages, synced = false) {
    const clean = normalizeMessages(messages);
    if (!clean.length) return null;
    const chatId = id || createChatId();
    const lastTs = clean[clean.length - 1].timestamp || Date.now();
    const session = {
      id: chatId,
      title: getChatTitle(clean),
      messages: clean,
      updatedAt: Math.max(Date.now(), lastTs),
      synced: !!synced
    };
    const idx = localSessions.findIndex(item => item.id === chatId);
    if (idx >= 0) {
      if (!synced) session.synced = false;
      localSessions.splice(idx, 1);
    }
    localSessions.unshift(session);
    saveLocalSessions();
    return session;
  }

  function persistActiveConversation(synced = false) {
    saveLocalHistory(currentMessages);
    if (!currentMessages.length) return null;
    if (!currentChatId) currentChatId = createChatId();
    saveActiveChatId(currentChatId);
    return upsertLocalSession(currentChatId, currentMessages, synced);
  }

  function getMergedHistoryItems() {
    const map = new Map();
    const addItem = (item, source) => {
      if (!item || !item.id) return;
      const messages = normalizeMessages(item.messages);
      if (!messages.length) return;
      const updatedAt = getUpdatedAtMs(item.updatedAt) || messages[messages.length - 1].timestamp || 0;
      const candidate = {
        id: String(item.id),
        title: String(item.title || getChatTitle(messages)).slice(0, 60),
        messages,
        updatedAt,
        source,
        synced: source === "cloud" ? true : !!item.synced
      };
      const existing = map.get(candidate.id);
      if (!existing) {
        map.set(candidate.id, candidate);
        return;
      }
      // Keep the richer/newer copy so unsynced local turns never get hidden by stale cloud data
      const preferCandidate =
        candidate.messages.length > existing.messages.length ||
        (candidate.messages.length === existing.messages.length && candidate.source === "cloud" && existing.source !== "cloud") ||
        (candidate.messages.length === existing.messages.length && candidate.updatedAt > existing.updatedAt);
      if (preferCandidate) {
        map.set(candidate.id, {
          ...candidate,
          synced: candidate.messages.length === existing.messages.length
            ? (existing.synced || candidate.synced)
            : candidate.synced
        });
      }
    };

    cachedCloudChats.forEach(item => addItem(item, "cloud"));
    localSessions.forEach(item => addItem(item, item.synced ? "cloud" : "local"));
    if (currentMessages.length) {
      const lastTs = Number(currentMessages[currentMessages.length - 1]?.timestamp) || Date.now();
      addItem({
        id: currentChatId || "local-current",
        title: getChatTitle(currentMessages),
        messages: currentMessages,
        updatedAt: lastTs,
        synced: false
      }, "local");
    }

    return Array.from(map.values()).sort((a, b) => b.updatedAt - a.updatedAt);
  }

  /* -------------------------------------------------------------------------
     3. UI helpers: messages, copy button, timestamps, scrolling, send button
     ------------------------------------------------------------------------- */
  function scrollToBottom() {
    if (!feed) return;
    requestAnimationFrame(() => {
      feed.scrollTop = feed.scrollHeight;
    });
  }

  function updateSendState() {
    const hasContent = input.value.trim().length > 0 || Boolean(pendingImage);
    sendButton.disabled = sending || !hasContent;
  }

  function autoResize() {
    input.style.height = "auto";
    input.style.height = Math.min(input.scrollHeight, 132) + "px";
  }

  function showTyping(show) {
    if (!typing) return;
    typing.hidden = !show;
    if (show) scrollToBottom();
  }

  function copyReplyText(text, button) {
    const markCopied = () => {
      const prev = button.textContent;
      button.textContent = "Copied";
      showToast("Reply copied!");
      window.setTimeout(() => { button.textContent = prev || "Copy"; }, 1400);
    };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(markCopied).catch(() => fallbackCopy(text, markCopied));
      return;
    }
    fallbackCopy(text, markCopied);
  }

  function fallbackCopy(text, onSuccess) {
    try {
      const temp = document.createElement("textarea");
      temp.value = text;
      temp.setAttribute("readonly", "");
      temp.style.cssText = "position:fixed;opacity:0;pointer-events:none";
      document.body.append(temp);
      temp.select();
      document.execCommand("copy");
      temp.remove();
      onSuccess();
    } catch {
      showToast("Copy is not available on this device.");
    }
  }

  function addMessageElement(msg, options = {}) {
    const isUser = msg.role === "user";
    if (welcome) welcome.hidden = true;

    const article = document.createElement("article");
    article.className = "anu-msg " + (isUser ? "anu-msg-user" : "anu-msg-assistant");

    const head = document.createElement("div");
    head.className = "anu-msg-head";
    const roleLabel = document.createElement("span");
    roleLabel.className = "anu-msg-role";
    roleLabel.textContent = isUser ? "You" : "Anu AI";
    head.append(roleLabel);

    const body = document.createElement("div");
    body.className = "anu-msg-body";

    if (isUser && msg.previewUrl) {
      const img = document.createElement("img");
      img.src = msg.previewUrl;
      img.alt = "Attached question photo";
      img.className = "anu-msg-image";
      img.addEventListener("click", () => {
        if (lightbox && lightboxImg) {
          lightboxImg.src = msg.previewUrl;
          lightbox.hidden = false;
        }
      });
      article.append(head, img);
    } else {
      article.append(head);
    }

    if (isUser) {
      body.textContent = msg.text;
    } else {
      renderFormattedContent(body, msg.text, { renderMath: options.renderMath !== false });
    }

    const foot = document.createElement("div");
    foot.className = "anu-msg-foot";
    const timeEl = document.createElement("time");
    timeEl.className = "anu-msg-time";
    timeEl.textContent = formatTimestamp(msg.timestamp || msg.createdAt);

    let copyBtn = null;
    if (!isUser) {
      copyBtn = document.createElement("button");
      copyBtn.type = "button";
      copyBtn.className = "anu-copy-btn";
      copyBtn.setAttribute("aria-label", "Copy reply");
      copyBtn.textContent = "Copy";
      let copySource = msg.text;
      copyBtn.addEventListener("click", () => copyReplyText(copySource, copyBtn));
      copyBtn._setSource = nextText => { copySource = nextText; };
      foot.append(timeEl, copyBtn);
    } else {
      foot.append(timeEl);
    }

    article.append(body, foot);
    messagesBox.append(article);
    scrollToBottom();
    return { article, body, copyBtn };
  }

  function renderMessages() {
    messagesBox.innerHTML = "";
    if (welcome) welcome.hidden = currentMessages.length > 0;
    currentMessages.forEach(msg => addMessageElement(msg, { renderMath: true }));
  }

  /* -------------------------------------------------------------------------
     4. Firebase AI / App Check placeholder detection + login gate
     ------------------------------------------------------------------------- */
  function getAiStatus() {
    const api = window.taskoraCloud;
    if (api && typeof api.getAiStatus === "function") {
      return api.getAiStatus();
    }
    return { configured: true, loading: true, firebaseReady: false, appCheckPlaceholder: false };
  }

  function showSetupNotice(status) {
    if (!setupNotice) return;
    setupNotice.hidden = false;
    if (setupDetail) {
      setupDetail.textContent = status.appCheckPlaceholder
        ? "Replace YOUR_RECAPTCHA_ENTERPRISE_SITE_KEY in cloud-auth.js to enable live Firebase AI Logic streaming."
        : "Update firebase-config.js with your Firebase Web App config to enable live Gemini streaming.";
    }
    if (sampleMath) {
      renderFormattedContent(sampleMath, SAMPLE_MATH_TEXT, { renderMath: true });
    }
  }

  function hideSetupNotice() {
    if (setupNotice) setupNotice.hidden = true;
  }

  function resetAiStateOnLogout() {
    cachedCloudChats = [];
    currentMessages = [];
    currentChatId = "";
    pendingImage = null;
    sending = false;
    closeHistoryDrawer();
    if (messagesBox) messagesBox.innerHTML = "";
    if (welcome) welcome.hidden = false;
    if (typing) typing.hidden = true;
    clearAttachment();
    updateSendState();
    renderHistoryDrawer();
  }

  function setGate(signedIn) {
    const status = getAiStatus();
    if (chat) chat.hidden = false;
    if (!status.loading && !status.configured) {
      showSetupNotice(status);
      if (statusText) statusText.textContent = "Setup preview • Sample KaTeX";
      return;
    }
    hideSetupNotice();
    if (signedIn) {
      if (statusText) statusText.textContent = "Online • EKAVRIT Study Assistant";
      if (!currentChatId) {
        loadLatestChat().catch(error => {
          console.error("Anu chat history could not load from cloud:", error);
          showToast("Cloud chats could not load. Showing local history.");
        });
      }
      showPrivacyIfNeeded();
      setupNativeSpeechIfAvailable();
    } else {
      if (statusText) statusText.textContent = "EKAVRIT Study Assistant";
    }
  }

  function showPrivacyIfNeeded() {
    let accepted = false;
    try {
      accepted = localStorage.getItem(PRIVACY_KEY) === "accepted";
    } catch {}
    privacy.hidden = accepted;
  }

  function createChatId() {
    return window.crypto && window.crypto.randomUUID
      ? window.crypto.randomUUID()
      : "chat-" + Date.now() + "-" + Math.random().toString(36).slice(2, 10);
  }

  function renderHistoryDrawer() {
    if (!historyList) return;
    historyList.innerHTML = "";
    const items = getMergedHistoryItems();
    if (!items.length) {
      const empty = document.createElement("p");
      empty.className = "anu-history-empty";
      empty.textContent = "No saved chats yet.";
      historyList.append(empty);
      return;
    }
    items.forEach(item => {
      const btn = document.createElement("button");
      btn.type = "button";
      const isCurrent = item.id === currentChatId || (item.id === "local-current" && !currentChatId);
      btn.className = "anu-history-item" + (isCurrent ? " active" : "");
      const title = document.createElement("strong");
      title.textContent = String(item.title || "Study chat").slice(0, 60);
      const count = Array.isArray(item.messages) ? item.messages.length : 0;
      const timeLabel = item.updatedAt ? " • " + formatTimestamp(item.updatedAt) : "";
      const meta = document.createElement("small");
      meta.textContent = (item.synced ? "" : "This device • ") +
        `${count} message${count === 1 ? "" : "s"}${timeLabel}`;
      btn.append(title, meta);
      btn.addEventListener("click", () => {
        if (!isCurrent) {
          if (currentMessages.length) {
            persistActiveConversation(false);
            if (window.taskoraCloud && window.taskoraCloud.getUser()) {
              saveCloudChat().catch(() => {});
            }
          }
          currentChatId = item.id === "local-current" ? createChatId() : item.id;
          currentMessages = normalizeMessages(item.messages);
          saveActiveChatId(currentChatId);
          if (historySelect) historySelect.value = currentChatId;
          saveLocalHistory(currentMessages);
          renderMessages();
        }
        closeHistoryDrawer();
        input.focus();
      });
      historyList.append(btn);
    });
  }

  function resetClearConfirm() {
    if (historyConfirm) historyConfirm.hidden = true;
    if (drawerClearBtn) drawerClearBtn.hidden = false;
  }

  function openHistoryDrawer() {
    if (!historyDrawer || !historyBackdrop) return;
    resetClearConfirm();
    // Always persist the current live conversation as soon as History is clicked
    if (currentMessages.length) {
      persistActiveConversation(false);
    }
    renderHistoryDrawer();
    historyDrawer.classList.add("open");
    historyBackdrop.classList.add("open");
    historyDrawer.setAttribute("aria-hidden", "false");
    historyBackdrop.setAttribute("aria-hidden", "false");
    if (historyBtn) historyBtn.setAttribute("aria-expanded", "true");
    if (window.taskoraCloud && window.taskoraCloud.getUser()) {
      const saveFirst = currentMessages.length
        ? saveCloudChat().catch(err => console.warn("Active chat cloud save deferred:", err))
        : Promise.resolve();
      saveFirst
        .then(() => syncUnsyncedSessions())
        .then(() => loadLatestChat())
        .then(renderHistoryDrawer)
        .catch(() => renderHistoryDrawer());
    }
  }

  function closeHistoryDrawer() {
    if (!historyDrawer || !historyBackdrop) return;
    resetClearConfirm();
    historyDrawer.classList.remove("open");
    historyBackdrop.classList.remove("open");
    historyDrawer.setAttribute("aria-hidden", "true");
    historyBackdrop.setAttribute("aria-hidden", "true");
    if (historyBtn) historyBtn.setAttribute("aria-expanded", "false");
  }

  async function syncUnsyncedSessions() {
    const api = window.taskoraCloud;
    if (!api || !api.getUser()) return;
    const pending = localSessions.filter(item => !item.synced && item.messages.length > 0).slice(0, 10);
    for (const session of pending) {
      try {
        const textOnly = normalizeMessages(session.messages).map(item => ({
          role: item.role === "user" ? "user" : "assistant",
          text: item.text,
          createdAt: item.timestamp || Date.now()
        }));
        await api.saveAiChat(session.id, session.title || getChatTitle(textOnly), textOnly);
        session.synced = true;
      } catch (err) {
        console.warn("Deferred chat sync skipped:", err);
        break;
      }
    }
    if (pending.length) saveLocalSessions();
  }

  async function loadLatestChat() {
    const api = window.taskoraCloud;
    if (!api || !api.getUser()) return;
    const chats = await api.getAiChats();
    cachedCloudChats = Array.isArray(chats) ? chats : [];
    const merged = getMergedHistoryItems();
    if (historySelect) {
      historySelect.innerHTML = '<option value="">Recent chats</option>';
      merged.forEach(item => {
        const option = document.createElement("option");
        option.value = item.id;
        option.textContent = String(item.title || "Study chat").slice(0, 60);
        historySelect.append(option);
      });
    }
    if (cachedCloudChats.length && !currentMessages.length && !loadActiveChatId()) {
      currentChatId = cachedCloudChats[0].id;
      currentMessages = normalizeMessages(cachedCloudChats[0].messages);
      saveActiveChatId(currentChatId);
      if (historySelect) historySelect.value = currentChatId;
      saveLocalHistory(currentMessages);
      renderMessages();
    } else if (!currentChatId && currentMessages.length) {
      // Never overwrite an older cloud chat ID when the active chat came from local storage
      currentChatId = createChatId();
      saveActiveChatId(currentChatId);
    }
    if (historySelect && currentChatId) historySelect.value = currentChatId;
    renderHistoryDrawer();
  }

  async function saveCloudChat() {
    const api = window.taskoraCloud;
    if (!api || !api.getUser() || !currentMessages.length) return;
    const cleanMessages = normalizeMessages(currentMessages);
    const persistable = cleanMessages.filter(item => !item.isError);
    if (!persistable.length) return;
    const title = getChatTitle(persistable);
    const id = currentChatId || (currentChatId = createChatId());
    saveActiveChatId(id);
    const textOnly = persistable.map(item => ({
      role: item.role === "user" ? "user" : "assistant",
      text: item.text,
      createdAt: item.timestamp || Date.now()
    }));
    await api.saveAiChat(id, title, textOnly);
    const now = Date.now();
    upsertLocalSession(id, cleanMessages, true);
    const existingIdx = cachedCloudChats.findIndex(item => item.id === id);
    const summary = { id, title, messages: textOnly, updatedAt: now };
    if (existingIdx >= 0) {
      cachedCloudChats.splice(existingIdx, 1);
    }
    cachedCloudChats.unshift(summary);
    renderHistoryDrawer();
  }

  /* -------------------------------------------------------------------------
     5. Image upload & canvas compression (max 1024px, JPEG quality 0.8)
     ------------------------------------------------------------------------- */
  function clearAttachment() {
    pendingImage = null;
    if (imageInput) imageInput.value = "";
    if (attachPreview) attachPreview.hidden = true;
    updateSendState();
  }

  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = ev => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;
          if (width > MAX_IMAGE_DIM || height > MAX_IMAGE_DIM) {
            const ratio = Math.min(MAX_IMAGE_DIM / width, MAX_IMAGE_DIM / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            reject(new Error("Canvas unavailable."));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const dataUrl = canvas.toDataURL("image/jpeg", JPEG_QUALITY);
          const base64 = dataUrl.split(",")[1] || "";
          const padding = base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0;
          const bytes = Math.max(0, Math.floor((base64.length * 3) / 4) - padding);
          const sizeKb = Math.max(1, Math.round(bytes / 1024));
          resolve({
            dataUrl,
            base64,
            mimeType: "image/jpeg",
            sizeKb,
            name: file.name || "question.jpg"
          });
        };
        img.src = ev.target.result;
      };
      reader.readAsDataURL(file);
    });
  }

  /* -------------------------------------------------------------------------
     6. Streaming message send flow
     ------------------------------------------------------------------------- */
  async function sendMessage(overrideText) {
    if (sending) return;
    const raw = typeof overrideText === "string" ? overrideText : input.value;
    const clean = String(raw || "").trim();
    const imageObj = pendingImage;
    if (!clean && !imageObj) return;

    if (clean.length > MAX_PROMPT_LENGTH) {
      showToast("Please keep each question under 1,000 characters.");
      return;
    }

    if (isListening && browserRecognition) {
      try { browserRecognition.stop(); } catch {}
    }

    const status = getAiStatus();
    const userText = clean || "Please solve the question shown in this image step by step.";
    const historyForModel = sanitizeHistory(currentMessages);

    if (!status.loading && !status.configured) {
      const userMsg = { role: "user", text: userText, timestamp: Date.now(), previewUrl: imageObj?.dataUrl || "" };
      currentMessages.push({ role: "user", text: userText, timestamp: userMsg.timestamp });
      addMessageElement(userMsg);
      input.value = "";
      autoResize();
      clearAttachment();
      const noticeReply = "Firebase AI Logic / App Check keys are still placeholders. Update `firebase-config.js` or `RECAPTCHA_SITE_KEY` in `cloud-auth.js` for live Gemini replies.\n\n" + SAMPLE_MATH_TEXT;
      const modelMsg = { role: "model", text: noticeReply, timestamp: Date.now() };
      currentMessages.push(modelMsg);
      persistActiveConversation(false);
      renderHistoryDrawer();
      addMessageElement(modelMsg, { renderMath: true });
      return;
    }

    const api = window.taskoraCloud;
    if (!api || !api.getUser()) {
      showToast("Please sign in to continue.");
      window.dispatchEvent(new Event("taskora-open-login"));
      return;
    }
    if (localStorage.getItem(PRIVACY_KEY) !== "accepted") {
      showPrivacyIfNeeded();
      return;
    }

    sending = true;
    sendButton.disabled = true;
    input.disabled = true;

    const userMsg = {
      role: "user",
      text: userText,
      timestamp: Date.now(),
      previewUrl: imageObj ? imageObj.dataUrl : ""
    };
    currentMessages.push({ role: "user", text: userText, timestamp: userMsg.timestamp });
    persistActiveConversation(false);
    renderHistoryDrawer();
    addMessageElement(userMsg);

    input.value = "";
    autoResize();
    clearAttachment();
    showTyping(true);

    let streamBubble = null;
    try {
      let fullReply = "";
      const onChunk = (_chunk, accumulated) => {
        fullReply = accumulated;
        if (!streamBubble) {
          showTyping(false);
          streamBubble = addMessageElement(
            { role: "model", text: "", timestamp: Date.now() },
            { renderMath: false }
          );
        }
        renderFormattedContent(streamBubble.body, fullReply, { renderMath: false });
        if (streamBubble.copyBtn && streamBubble.copyBtn._setSource) {
          streamBubble.copyBtn._setSource(fullReply);
        }
        scrollToBottom();
      };

      const finalText = typeof api.askAIStream === "function"
        ? await api.askAIStream(historyForModel, userText, appLanguage(), {
            image: imageObj ? { mimeType: imageObj.mimeType, base64: imageObj.base64 } : null,
            onChunk
          })
        : await api.askAI(historyForModel, userText, appLanguage());

      const reply = String(finalText || fullReply || "").trim();
      if (!reply) throw new Error("Anu could not prepare an answer. Please try again.");

      showTyping(false);
      if (!streamBubble) {
        streamBubble = addMessageElement(
          { role: "model", text: reply, timestamp: Date.now() },
          { renderMath: true }
        );
      } else {
        renderFormattedContent(streamBubble.body, reply, { renderMath: true });
        if (streamBubble.copyBtn && streamBubble.copyBtn._setSource) {
          streamBubble.copyBtn._setSource(reply);
        }
      }

      currentMessages.push({ role: "model", text: reply, timestamp: Date.now() });
      persistActiveConversation(false);
      renderHistoryDrawer();
      scrollToBottom();

      try {
        await saveCloudChat();
      } catch (saveError) {
        console.warn("Reply received, cloud chat sync skipped:", saveError);
      }
    } catch (error) {
      showTyping(false);
      const rawDetail = String(error?.code || "") + " " + String(error?.name || "") + " " + String(error?.message || error || "");
      const message = error.code === "DAILY_LIMIT"
        ? "You have reached today's 30-message limit. Come back tomorrow and Anu will be ready to help."
        : error.code === "AI_NOT_CONFIGURED"
          ? "Firebase AI Logic setup is incomplete. " + SAMPLE_MATH_TEXT
          : (error.code === "OFFLINE" || (typeof navigator !== "undefined" && navigator.onLine === false))
            ? "Internet offline lag raha hai. Connection on karke dobara try karo."
            : /app.?check/i.test(rawDetail)
              ? "App security verification fail ho gaya. App/page reload karke dobara try karo."
              : /429|resource.?exhausted|requests.?throttled|quota|overload|503|unavailable/i.test(rawDetail)
                ? "Abhi Anu AI par traffic zyada hai. 10–15 second baad dobara try karo."
                : /failed to fetch|fetch failed|load failed|network|connection|reset|502|504|bad.?gateway|AI\/error|timeout|timed out|AbortError/i.test(rawDetail)
                  ? "Network glitch ki wajah se Anu AI se connection drop ho gaya. Ek baar dobara send karo."
                  : (error.message || "Anu is resting, please try again in a bit.");
      if (streamBubble) {
        renderFormattedContent(streamBubble.body, message, { renderMath: true });
        if (streamBubble.copyBtn && streamBubble.copyBtn._setSource) {
          streamBubble.copyBtn._setSource(message);
        }
      } else {
        addMessageElement({ role: "model", text: message, timestamp: Date.now() }, { renderMath: true });
      }
      currentMessages.push({ role: "model", text: message, timestamp: Date.now(), isError: true });
      persistActiveConversation(false);
      renderHistoryDrawer();
      try {
        await saveCloudChat();
      } catch (saveError) {
        console.warn("Error reply saved locally; cloud sync deferred:", saveError);
      }
      if (error.code !== "DAILY_LIMIT" && error.code !== "AI_NOT_CONFIGURED") {
        console.error("Anu request failed:", error);
      }
    } finally {
      sending = false;
      input.disabled = false;
      updateSendState();
      input.focus();
    }
  }

  /* -------------------------------------------------------------------------
     7. Voice input (Capacitor native + Web Speech API en-IN with pulsing state)
     ------------------------------------------------------------------------- */
  async function setupNativeSpeechIfAvailable() {
    const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (!isNative) return;
    try {
      const mod = await import("./ai-speech.bundle.js");
      nativeSpeech = mod.SpeechRecognition;
    } catch {
      nativeSpeech = null;
    }
  }

  function setListeningState(active) {
    isListening = active;
    micButton.classList.toggle("is-listening", active);
    micButton.setAttribute("aria-pressed", String(active));
  }

  async function startVoiceInput() {
    const isNative = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
    if (isNative) {
      try {
        if (!nativeSpeech) await setupNativeSpeechIfAvailable();
        if (!nativeSpeech) {
          showToast("Voice input is not available on this device.");
          return;
        }
        const avail = await nativeSpeech.available();
        if (!avail || !avail.available) {
          showToast("Voice input is not available on this device.");
          return;
        }
        const perm = await nativeSpeech.requestPermissions();
        if (perm.speechRecognition !== "granted") {
          showToast("Please allow microphone permission to use voice input.");
          return;
        }
        setListeningState(true);
        const result = await nativeSpeech.start({
          language: "en-IN",
          maxResults: 1,
          popup: true,
          partialResults: false
        });
        const spoken = result && result.matches && result.matches[0];
        if (spoken) {
          input.value = (input.value ? input.value + " " : "") + spoken;
          autoResize();
          updateSendState();
          input.focus();
        }
      } catch (error) {
        console.warn("Native voice input unavailable:", error);
        showToast("Voice input is not available right now.");
      } finally {
        setListeningState(false);
      }
      return;
    }

    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      showToast("Voice input is not supported in this browser or WebView.");
      return;
    }
    if (isListening && browserRecognition) {
      browserRecognition.stop();
      return;
    }
    const recognition = new SpeechRecognition();
    browserRecognition = recognition;
    recognition.lang = "en-IN";
    recognition.maxAlternatives = 1;
    recognition.interimResults = true;
    recognition.continuous = false;
    const baseText = input.value.trim();

    recognition.onstart = () => setListeningState(true);
    recognition.onresult = event => {
      let transcript = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        transcript += event.results[i][0].transcript;
      }
      input.value = baseText ? `${baseText} ${transcript}` : transcript;
      autoResize();
      updateSendState();
    };
    recognition.onerror = event => {
      if (event && event.error === "not-allowed") {
        showToast("Please allow microphone permission for voice input.");
      } else if (!event || event.error !== "aborted") {
        showToast("Could not hear you clearly. Please try again.");
      }
    };
    recognition.onend = () => {
      setListeningState(false);
      browserRecognition = null;
      input.focus();
    };
    try {
      recognition.start();
    } catch {
      setListeningState(false);
      showToast("Microphone is busy. Please try again.");
    }
  }

  /* -------------------------------------------------------------------------
     8. Event wiring
     ------------------------------------------------------------------------- */
  if (mathToggle && mathToolbar) {
    mathToggle.addEventListener("click", () => {
      const open = mathToolbar.classList.toggle("open");
      mathToggle.classList.toggle("is-active", open);
      mathToggle.setAttribute("aria-expanded", String(open));
    });
    mathToolbar.addEventListener("click", event => {
      const key = event.target.closest("[data-insert]");
      if (!key) return;
      const symbol = key.dataset.insert || "";
      const start = typeof input.selectionStart === "number" ? input.selectionStart : input.value.length;
      const end = typeof input.selectionEnd === "number" ? input.selectionEnd : start;
      input.value = input.value.slice(0, start) + symbol + input.value.slice(end);
      const cursor = start + (symbol === "√()" ? 2 : symbol.length);
      input.setSelectionRange(cursor, cursor);
      autoResize();
      updateSendState();
      input.focus();
    });
  }

  if (picButton && imageInput) {
    picButton.addEventListener("click", () => imageInput.click());
    imageInput.addEventListener("change", async event => {
      const file = event.target.files && event.target.files[0];
      if (!file) return;
      if (!file.type.startsWith("image/")) {
        showToast("Please select a valid image file.");
        return;
      }
      try {
        pendingImage = await compressImage(file);
        if (attachThumb) attachThumb.src = pendingImage.dataUrl;
        if (attachName) attachName.textContent = pendingImage.name;
        if (attachSize) attachSize.textContent = `${pendingImage.sizeKb} KB (compressed JPEG)`;
        if (attachPreview) attachPreview.hidden = false;
        updateSendState();
        input.focus();
      } catch (error) {
        console.warn("Image compression failed:", error);
        showToast("Could not load that image. Please try another photo.");
      }
    });
  }

  if (attachRemove) attachRemove.addEventListener("click", clearAttachment);
  if (lightbox) lightbox.addEventListener("click", () => { lightbox.hidden = true; });

  input.addEventListener("input", () => {
    autoResize();
    updateSendState();
  });

  input.addEventListener("keydown", event => {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      sendMessage();
    }
  });

  form.addEventListener("submit", event => {
    event.preventDefault();
    sendMessage();
  });

  micButton.addEventListener("click", startVoiceInput);

  const resetChat = (skipSave = false) => {
    if (!skipSave && currentMessages.length) {
      persistActiveConversation(false);
      if (window.taskoraCloud && window.taskoraCloud.getUser()) {
        saveCloudChat().catch(() => {});
      }
    }
    currentChatId = createChatId();
    currentMessages = [];
    saveActiveChatId(currentChatId);
    clearAttachment();
    saveLocalHistory([]);
    if (historySelect) historySelect.value = "";
    renderMessages();
    renderHistoryDrawer();
    closeHistoryDrawer();
    updateSendState();
    input.focus();
  };

  if ($("aiNewChat")) $("aiNewChat").addEventListener("click", () => resetChat(false));
  if ($("anuHeaderNewChat")) $("anuHeaderNewChat").addEventListener("click", () => resetChat(false));
  if (drawerNewChat) drawerNewChat.addEventListener("click", () => resetChat(false));

  if (historyBtn) {
    historyBtn.addEventListener("click", () => {
      if (historyDrawer && historyDrawer.classList.contains("open")) closeHistoryDrawer();
      else openHistoryDrawer();
    });
  }
  if (historyClose) historyClose.addEventListener("click", closeHistoryDrawer);
  if (historyBackdrop) historyBackdrop.addEventListener("click", closeHistoryDrawer);

  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && historyDrawer && historyDrawer.classList.contains("open")) {
      closeHistoryDrawer();
    }
  });

  const performClearHistory = async () => {
    const api = window.taskoraCloud;
    if (api && api.getUser()) {
      try {
        await api.clearAiChats();
      } catch {
        showToast("Chat history could not be cleared. Please try again.");
        return;
      }
    }
    cachedCloudChats = [];
    localSessions = [];
    saveLocalSessions();
    saveActiveChatId("");
    resetChat(true);
    showToast("Your chat history has been cleared.");
  };

  if (drawerClearBtn && historyConfirm) {
    drawerClearBtn.addEventListener("click", () => {
      drawerClearBtn.hidden = true;
      historyConfirm.hidden = false;
    });
  }
  if (clearCancelBtn) clearCancelBtn.addEventListener("click", resetClearConfirm);
  if (clearConfirmBtn) clearConfirmBtn.addEventListener("click", performClearHistory);

  if ($("aiClearHistory")) {
    $("aiClearHistory").addEventListener("click", performClearHistory);
  }

  view.querySelectorAll("[data-ai-prompt]").forEach(button => {
    button.addEventListener("click", () => {
      const prompt = button.dataset.aiPrompt || "";
      if (prompt) sendMessage(prompt);
    });
  });

  if ($("aiPrivacyAccept")) {
    $("aiPrivacyAccept").addEventListener("click", () => {
      try { localStorage.setItem(PRIVACY_KEY, "accepted"); } catch {}
      privacy.hidden = true;
      input.focus();
    });
  }

  if ($("aiBackButton")) {
    $("aiBackButton").addEventListener("click", () => {
      closeHistoryDrawer();
      if (history.state && history.state.taskoraView === "anu-ai-screen") {
        history.back();
      } else {
        document.querySelectorAll(".view").forEach(item => item.classList.toggle("active", item.id === "dashboardView"));
        document.querySelectorAll(".nav-item").forEach(btn => btn.classList.toggle("active", btn.dataset.nav === "dashboardView"));
      }
    });
  }

  if (tile) {
    tile.addEventListener("click", () => {
      setGate(!!(window.taskoraCloud && window.taskoraCloud.getUser()));
      scrollToBottom();
    });
  }

  window.addEventListener("taskora-auth-state", event => {
    const signedIn = !!event.detail && !!event.detail.signedIn;
    if (!signedIn) {
      resetAiStateOnLogout();
    }
    setGate(signedIn);
  });

  window.addEventListener("taskora-cloud-loaded", () => {
    if (window.taskoraCloud && window.taskoraCloud.getUser()) {
      setGate(true);
    }
  });

  window.addEventListener("taskora-theme-changed", () => {
    view.style.colorScheme = getComputedStyle(document.documentElement).colorScheme;
  });

  // Expose read-only test hooks for local verification
  window.ekavritAnuHelpers = {
    sanitizeHistory,
    normalizeMessages,
    renderFormattedContent,
    loadLocalHistory,
    saveLocalHistory,
    loadLocalSessions,
    getMergedHistoryItems
  };

  // Re-run KaTeX on any rendered math once deferred KaTeX scripts finish loading
  window.addEventListener("load", () => {
    runKatex(messagesBox);
    if (setupNotice && !setupNotice.hidden && sampleMath) runKatex(sampleMath);
  });

  // Bootstrap from localStorage: restore multi-session archive + full active conversation
  localSessions = loadLocalSessions();
  const savedActiveId = loadActiveChatId();
  const activeSession = savedActiveId
    ? localSessions.find(item => item.id === savedActiveId)
    : null;
  if (activeSession) {
    currentChatId = activeSession.id;
    currentMessages = normalizeMessages(activeSession.messages);
  } else {
    currentMessages = loadRawLocalHistory();
    if (currentMessages.length) {
      currentChatId = savedActiveId || createChatId();
      persistActiveConversation(false);
    } else {
      currentChatId = savedActiveId || "";
    }
  }
  renderMessages();
  // Browser Back closes Anu's drawer and image preview through their local lifecycle.
  window.addEventListener("taskora-history-pop", (event) => {
    const overlays = Array.isArray(event.detail?.state?.overlays) ? event.detail.state.overlays : [];
    if (!overlays.includes("anuHistoryDrawer")) closeHistoryDrawer();
    if (!overlays.includes("anuLightbox") && lightbox) {
      lightbox.hidden = true;
      if (lightboxImg) lightboxImg.removeAttribute("src");
    }
  });

  renderHistoryDrawer();
  updateSendState();
  setGate(!!(window.taskoraCloud && window.taskoraCloud.getUser()));
})();
