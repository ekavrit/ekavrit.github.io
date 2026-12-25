(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const community = $("communityView");
  if (!community || community.dataset.commV2 !== "true") return;

  const PREVIEW_DOUBTS_KEY = "ekavrit_comm_doubts_preview_v1";
  const PREVIEW_ROOMS_KEY = "ekavrit_comm_rooms_preview_v1";
  const LAST_TAB_KEY = "ekavrit_comm_last_tab_v1";
  const COOLDOWN_MS = 5000;
  const DOUBT_PAGE_SIZE = 35;

  const COLORS = ["#0284c7", "#7c3aed", "#059669", "#db2777", "#d97706", "#4f46e5"];
  const SAFE_IMG_RE = /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/;
  const ALLOWED_NUDGES = ["🔥", "📚", "💪", "👏"];

  let previousViewId = "dashboardView";
  let currentTab = safeSessionGet(LAST_TAB_KEY) === "study" ? "study" : "doubts";
  let subjectFilter = "All";
  let searchQuery = "";
  let createDuration = 45;
  let pendingImageData = null;
  let lastDoubtPostAt = 0;
  let cooldownTimer = null;

  let liveDoubts = [];
  let olderDoubts = [];
  let lastCursorDoc = null;
  let hasMoreDoubts = false;
  let doubtsUnsub = null;
  let replyUnsubs = new Map();
  let openReplyIds = new Set();
  let repliesCache = new Map();

  let activeRoomId = "";
  let activeRoomCode = "";
  let activeRoomData = null;
  let insideRoomId = null;
  let insideRoomData = null;
  let roomUnsub = null;
  let roomMsgsUnsub = null;
  let roomMessages = [];
  let timerTick = null;
  let pendingDelete = null;
  let deleting = false;
  let statusTimer = null;

  function safeSessionGet(key) {
    try { return sessionStorage.getItem(key); } catch { return null; }
  }
  function safeSessionSet(key, val) {
    try { sessionStorage.setItem(key, val); } catch {}
  }
  function readJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }
  function writeJson(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function isCloudSignedIn() {
    return !!(window.taskoraCloud && typeof window.taskoraCloud.getUser === "function" && window.taskoraCloud.getUser());
  }

  function currentActor() {
    const u = window.taskoraCloud?.getUser?.();
    if (u) {
      const displayName = String(u.displayName || "Student").trim().slice(0, 40) || "Student";
      const initials = displayName.split(/\s+/).map((w) => w[0] || "").join("").toUpperCase().slice(0, 2) || "ST";
      const seed = String(u.uid).split("").reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
      return { uid: u.uid, displayName, initials, avatarColor: COLORS[seed % COLORS.length], isGuest: false };
    }
    return { uid: "guest-local", displayName: "You (Preview)", initials: "YO", avatarColor: "#0284c7", isGuest: true };
  }

  function scopedKey(prefix) {
    return `${prefix}_${currentActor().uid}`;
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function setStatus(msg, isError = false, autoClearMs = 0) {
    const el = $("commStatusBar");
    if (!el) return;
    el.textContent = msg || "";
    el.classList.toggle("is-error", !!isError);
    el.hidden = !msg;
    clearTimeout(statusTimer);
    if (msg && autoClearMs > 0) {
      statusTimer = setTimeout(() => { el.hidden = true; }, autoClearMs);
    }
  }

  function setLiveBadge(text) {
    const el = $("commLiveStatus");
    if (el) el.textContent = text;
  }

  function formatCode(code) {
    const c = String(code || "").replace(/\D/g, "").slice(0, 6);
    return c.length === 6 ? c.slice(0, 3) + " " + c.slice(3) : c;
  }

  function formatRelativeTime(ts) {
    let ms = 0;
    if (!ts) return "Just now";
    if (typeof ts.toMillis === "function") ms = ts.toMillis();
    else if (typeof ts.seconds === "number") ms = ts.seconds * 1000;
    else if (typeof ts === "number") ms = ts;
    else ms = Date.parse(ts) || 0;
    if (!ms) return "Just now";
    const diff = Math.max(0, Math.floor((Date.now() - ms) / 1000));
    if (diff < 60) return "Just now";
    if (diff < 3600) return Math.floor(diff / 60) + "m ago";
    if (diff < 86400) return Math.floor(diff / 3600) + "h ago";
    return new Date(ms).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
  }

  function safeImageSrc(src) {
    return typeof src === "string" && SAFE_IMG_RE.test(src) ? src : "";
  }

  function copyCodeSafe(code) {
    const label = "Copied " + formatCode(code) + "!";
    if (navigator.clipboard && window.isSecureContext) {
      navigator.clipboard.writeText(code).then(() => showToast(label)).catch(() => fallbackCopy(code, label));
    } else {
      fallbackCopy(code, label);
    }
  }

  function fallbackCopy(text, label) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand("copy");
      showToast(label);
    } catch {
      showToast("Code: " + formatCode(text));
    }
    ta.remove();
  }

  function friendlyFirestoreError(err, fallback) {
    const code = err?.code || "";
    if (code === "permission-denied") return "Permission denied. Publish the updated firestore.rules in Firebase Console.";
    if (code === "unavailable") return "Offline or server unreachable. Please check your internet connection.";
    return err?.message || fallback;
  }

  function getRecentRooms() {
    const list = readJson(scopedKey("ekavrit_comm_recent_rooms"), []);
    return Array.isArray(list) ? list.filter((r) => r && /^\d{6}$/.test(String(r.code))) : [];
  }

  function rememberRecentRoom(room) {
    if (!room || !/^\d{6}$/.test(String(room.code))) return;
    const entry = {
      roomId: String(room.roomId || room.code),
      code: String(room.code),
      name: String(room.name || "Study Room").slice(0, 40),
      durationMin: Number(room.durationMin) || 45,
      silentFocus: !!room.silentFocus,
      visitedAt: Date.now()
    };
    const next = [entry, ...getRecentRooms().filter((r) => r.code !== entry.code)].slice(0, 5);
    writeJson(scopedKey("ekavrit_comm_recent_rooms"), next);
  }

  function saveActiveRoomPointer(room) {
    if (!room) {
      activeRoomId = "";
      activeRoomCode = "";
      activeRoomData = null;
      try { localStorage.removeItem(scopedKey("ekavrit_comm_active_room")); } catch {}
      return;
    }
    activeRoomId = String(room.roomId || room.code);
    activeRoomCode = String(room.code);
    activeRoomData = room;
    writeJson(scopedKey("ekavrit_comm_active_room"), { roomId: activeRoomId, code: activeRoomCode });
  }

  /* ================= Preview / Offline Local Store ================= */
  function loadPreviewDoubts() {
    const stored = readJson(PREVIEW_DOUBTS_KEY, null);
    if (Array.isArray(stored)) return stored;
    return [
      {
        id: "preview-1",
        uid: "sample-aman",
        displayName: "Aman Sharma",
        initials: "AS",
        avatarColor: "#0284c7",
        subject: "Math",
        text: "Can someone explain how to find the derivative of x^(sin x) step-by-step using logarithmic differentiation?",
        imageData: null,
        helpfulUids: [],
        helpfulCount: 12,
        replyCount: 1,
        createdAt: Date.now() - 12 * 60 * 1000,
        _replies: [
          { id: "pr-1", uid: "sample-priya", displayName: "Priya Patel", initials: "PP", text: "Take ln on both sides: ln(y) = sin(x)·ln(x), then apply the product rule!", createdAt: Date.now() - 6 * 60 * 1000 }
        ]
      },
      {
        id: "preview-2",
        uid: "sample-priya",
        displayName: "Priya Patel",
        initials: "PP",
        avatarColor: "#7c3aed",
        subject: "Physics",
        text: "Why is the electric field inside a charged conductor zero in electrostatic equilibrium?",
        imageData: null,
        helpfulUids: [],
        helpfulCount: 8,
        replyCount: 0,
        createdAt: Date.now() - 48 * 60 * 1000,
        _replies: []
      }
    ];
  }

  function savePreviewDoubts(items) {
    writeJson(PREVIEW_DOUBTS_KEY, items);
  }

  function loadPreviewRooms() {
    const stored = readJson(PREVIEW_ROOMS_KEY, null);
    if (stored && typeof stored === "object") return stored;
    return {
      "742901": {
        roomId: "preview-742901",
        code: "742901",
        name: "Physics Boards Revision",
        hostUid: "sample-aman",
        hostName: "Aman Sharma",
        pomoEnabled: true,
        chatEnabled: true,
        silentFocus: false,
        durationMin: 45,
        timerDurationSec: 45 * 60,
        timerRemainingSec: 45 * 60,
        timerRunning: false,
        timerEndsAt: null,
        memberUids: ["sample-aman", "sample-priya"],
        members: {
          "sample-aman": { name: "Aman Sharma", initials: "AS", color: "#0284c7", joinedAt: Date.now() - 600000 },
          "sample-priya": { name: "Priya Patel", initials: "PP", color: "#7c3aed", joinedAt: Date.now() - 300000 }
        },
        _messages: [
          { id: "pm-1", uid: "sample-aman", displayName: "Aman Sharma", text: "Starting Electrostatics numericals now!", type: "chat", createdAt: Date.now() - 240000 },
          { id: "pm-2", uid: "sample-priya", displayName: "Priya Patel", text: "Let's do a solid 45m sprint!", type: "chat", createdAt: Date.now() - 120000 }
        ]
      }
    };
  }

  function savePreviewRooms(map) {
    writeJson(PREVIEW_ROOMS_KEY, map);
  }

  /* ================= Navigation & Lifecycle ================= */
  function openCommunity() {
    const active = document.querySelector(".view.active");
    if (active && active.id && active.id !== "communityView") {
      previousViewId = active.id;
    }
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "communityView"));
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.remove("active"));
    window.scrollTo({ top: 0, behavior: "instant" });
    switchTab(currentTab);
    activateDataMode();
  }

  function goBack() {
    closeRoomOverlay(false);
    closeAskModal();
    closeLightbox();
    closeDeleteDialog();
    const target = document.getElementById(previousViewId) ? previousViewId : "dashboardView";
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === target));
    document.querySelectorAll(".nav-item").forEach((b) => b.classList.toggle("active", b.dataset.nav === target));
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function switchTab(tab) {
    currentTab = tab === "study" ? "study" : "doubts";
    safeSessionSet(LAST_TAB_KEY, currentTab);
    const isDoubts = currentTab === "doubts";
    $("commTabDoubts")?.classList.toggle("active", isDoubts);
    $("commTabStudy")?.classList.toggle("active", !isDoubts);
    $("commTabDoubts")?.setAttribute("aria-selected", String(isDoubts));
    $("commTabStudy")?.setAttribute("aria-selected", String(!isDoubts));
    $("commPaneDoubts")?.classList.toggle("active", isDoubts);
    $("commPaneStudy")?.classList.toggle("active", !isDoubts);
    if (!isDoubts) renderStudyTab();
  }

  function cleanupCloudListeners() {
    if (doubtsUnsub) { doubtsUnsub(); doubtsUnsub = null; }
    replyUnsubs.forEach((fn) => fn());
    replyUnsubs.clear();
    if (roomUnsub) { roomUnsub(); roomUnsub = null; }
    if (roomMsgsUnsub) { roomMsgsUnsub(); roomMsgsUnsub = null; }
  }

  function activateDataMode() {
    cleanupCloudListeners();
    const signedIn = isCloudSignedIn();
    const banner = $("commAuthBanner");
    if (banner) banner.hidden = signedIn;

    const savedPtr = readJson(scopedKey("ekavrit_comm_active_room"), null);
    activeRoomId = savedPtr?.roomId || "";
    activeRoomCode = savedPtr?.code || "";

    if (!signedIn) {
      setLiveBadge("Preview mode");
      liveDoubts = loadPreviewDoubts();
      olderDoubts = [];
      hasMoreDoubts = false;
      lastCursorDoc = null;
      repliesCache.clear();
      liveDoubts.forEach((d) => repliesCache.set(d.id, Array.isArray(d._replies) ? d._replies : []));
      const previewRooms = loadPreviewRooms();
      if (activeRoomCode && previewRooms[activeRoomCode]) {
        activeRoomData = previewRooms[activeRoomCode];
      } else {
        activeRoomData = null;
        activeRoomCode = "";
        activeRoomId = "";
      }
      renderDoubts();
      renderStudyTab();
      return;
    }

    if (!window.taskoraCloud?.watchDoubts) {
      setLiveBadge("Connecting…");
      setTimeout(() => { if (community.classList.contains("active")) activateDataMode(); }, 500);
      return;
    }

    setLiveBadge("Live sync");
    setStatus("");
    try {
      doubtsUnsub = window.taskoraCloud.watchDoubts(
        DOUBT_PAGE_SIZE,
        (items, meta) => {
          liveDoubts = Array.isArray(items) ? items : [];
          lastCursorDoc = meta?.lastDoc || null;
          hasMoreDoubts = !!meta?.hasMore;
          renderDoubts();
        },
        (err) => {
          setLiveBadge("Sync issue");
          setStatus(friendlyFirestoreError(err, "Could not load doubts right now."), true);
        }
      );
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Could not subscribe to doubts."), true);
    }

    if (activeRoomId) {
      subscribeActiveRoom(activeRoomId);
    } else {
      activeRoomData = null;
      renderStudyTab();
    }
  }

  /* ================= Tab 1: Doubts & Ask ================= */
  function mergedDoubts() {
    const map = new Map();
    for (const d of [...liveDoubts, ...olderDoubts]) {
      if (d && d.id) map.set(d.id, d);
    }
    return [...map.values()].sort((a, b) => {
      const ta = typeof a.createdAt?.toMillis === "function" ? a.createdAt.toMillis() : (Number(a.createdAt) || 0);
      const tb = typeof b.createdAt?.toMillis === "function" ? b.createdAt.toMillis() : (Number(b.createdAt) || 0);
      return tb - ta;
    });
  }

  function renderDoubts() {
    const list = $("commDoubtList");
    if (!list) return;
    const loadOlderBtn = $("commLoadOlderBtn");
    if (loadOlderBtn) loadOlderBtn.hidden = !isCloudSignedIn() || !hasMoreDoubts;

    const actor = currentActor();
    const q = searchQuery.trim().toLowerCase();
    const items = mergedDoubts().filter((d) => {
      const matchSubj = subjectFilter === "All" || d.subject === subjectFilter;
      const haystack = `${d.text || ""} ${d.displayName || ""} ${d.subject || ""}`.toLowerCase();
      return matchSubj && (!q || haystack.includes(q));
    });

    list.replaceChildren();
    if (!items.length) {
      const empty = document.createElement("div");
      empty.className = "comm-glass-card comm-empty-card";
      empty.textContent = q || subjectFilter !== "All"
        ? "No matching doubts yet. Try another subject or tap + Ask Doubt."
        : "No doubts yet. Be the first to ask a question!";
      list.append(empty);
      return;
    }

    items.forEach((d) => {
      const card = document.createElement("article");
      card.className = "comm-glass-card comm-doubt-card";
      card.dataset.doubtId = d.id;

      const head = document.createElement("div");
      head.className = "comm-doubt-head";
      const authorWrap = document.createElement("div");
      authorWrap.className = "comm-author-wrap";
      const avatar = document.createElement("div");
      avatar.className = "comm-avatar";
      avatar.style.background = /^#[0-9a-fA-F]{3,8}$/.test(d.avatarColor || "") ? d.avatarColor : "#0284c7";
      avatar.textContent = String(d.initials || "ST").slice(0, 2).toUpperCase();

      const authorText = document.createElement("div");
      authorText.style.minWidth = "0";
      const authorName = document.createElement("div");
      authorName.className = "comm-author-name";
      authorName.textContent = String(d.displayName || "Student").slice(0, 40);
      const authorMeta = document.createElement("div");
      authorMeta.className = "comm-author-meta";
      authorMeta.textContent = formatRelativeTime(d.createdAt);
      authorText.append(authorName, authorMeta);
      authorWrap.append(avatar, authorText);

      const subj = document.createElement("span");
      subj.className = "comm-subject-pill";
      subj.textContent = String(d.subject || "General");
      head.append(authorWrap, subj);

      const body = document.createElement("p");
      body.className = "comm-doubt-text";
      body.textContent = String(d.text || "");

      card.append(head, body);

      const imgUrl = safeImageSrc(d.imageData);
      if (imgUrl) {
        const photoBtn = document.createElement("button");
        photoBtn.type = "button";
        photoBtn.className = "comm-doubt-photo-btn";
        photoBtn.setAttribute("aria-label", "Preview attached image");
        const img = document.createElement("img");
        img.className = "comm-doubt-photo";
        img.src = imgUrl;
        img.alt = "Doubt attachment";
        img.loading = "lazy";
        photoBtn.append(img);
        photoBtn.onclick = () => openLightbox(imgUrl);
        card.append(photoBtn);
      }

      const actions = document.createElement("div");
      actions.className = "comm-doubt-actions";

      const helpfulUids = Array.isArray(d.helpfulUids) ? d.helpfulUids : [];
      const isLiked = helpfulUids.includes(actor.uid);
      const helpfulCount = Number(d.helpfulCount ?? helpfulUids.length) || 0;

      const helpfulBtn = document.createElement("button");
      helpfulBtn.type = "button";
      helpfulBtn.className = "comm-action-pill" + (isLiked ? " liked" : "");
      helpfulBtn.textContent = `👍 ${helpfulCount} Helpful`;
      helpfulBtn.onclick = () => handleHelpfulToggle(d.id);

      const replyList = repliesCache.get(d.id);
      const replyCount = Array.isArray(replyList) ? replyList.length : (Number(d.replyCount) || 0);
      const replyToggleBtn = document.createElement("button");
      replyToggleBtn.type = "button";
      replyToggleBtn.className = "comm-action-pill";
      replyToggleBtn.dataset.commReplyCount = d.id;
      replyToggleBtn.textContent = `💬 ${replyCount} ${replyCount === 1 ? "Reply" : "Replies"}`;
      replyToggleBtn.onclick = () => toggleRepliesPanel(d.id);

      actions.append(helpfulBtn, replyToggleBtn);

      if (d.uid && d.uid === actor.uid) {
        const delBtn = document.createElement("button");
        delBtn.type = "button";
        delBtn.className = "comm-action-pill comm-del-btn";
        delBtn.textContent = "Delete";
        delBtn.onclick = () => openDeleteDialog({ kind: "doubt", doubtId: d.id });
        actions.append(delBtn);
      }

      const repliesBox = document.createElement("div");
      repliesBox.className = "comm-replies-box" + (openReplyIds.has(d.id) ? " open" : "");
      repliesBox.id = "commReplies-" + d.id;

      const repliesContainer = document.createElement("div");
      renderRepliesInto(repliesContainer, d.id, replyList || [], actor);

      const replyForm = document.createElement("form");
      replyForm.className = "comm-reply-form";
      const replyInput = document.createElement("input");
      replyInput.type = "text";
      replyInput.className = "comm-reply-input";
      replyInput.placeholder = "Write a helpful reply…";
      replyInput.maxLength = 600;
      replyInput.required = true;
      const replySend = document.createElement("button");
      replySend.type = "submit";
      replySend.className = "comm-btn-primary comm-reply-send";
      replySend.textContent = "Reply";
      replyForm.append(replyInput, replySend);
      replyForm.onsubmit = async (e) => {
        e.preventDefault();
        const txt = replyInput.value.trim();
        if (!txt) return;
        replySend.disabled = true;
        try {
          await handleAddReply(d.id, txt);
          replyInput.value = "";
        } finally {
          replySend.disabled = false;
        }
      };

      repliesBox.append(repliesContainer, replyForm);
      card.append(actions, repliesBox);
      list.append(card);
    });
  }

  function renderRepliesInto(container, doubtId, replies, actor) {
    container.replaceChildren();
    if (!replies.length) {
      const none = document.createElement("div");
      none.className = "comm-card-desc";
      none.style.marginBottom = "6px";
      none.textContent = "No replies yet. Be the first to help!";
      container.append(none);
      return;
    }
    replies.forEach((r) => {
      const item = document.createElement("div");
      item.className = "comm-reply-item";
      const head = document.createElement("div");
      head.className = "comm-reply-head";
      const author = document.createElement("span");
      author.className = "comm-reply-author";
      author.textContent = String(r.displayName || "Student").slice(0, 40);
      const time = document.createElement("span");
      time.className = "comm-reply-time";
      time.textContent = formatRelativeTime(r.createdAt);
      head.append(author, time);
      if (r.uid && r.uid === actor.uid) {
        const del = document.createElement("button");
        del.type = "button";
        del.className = "comm-reply-del";
        del.textContent = "Delete";
        del.onclick = () => openDeleteDialog({ kind: "reply", doubtId, replyId: r.id });
        head.append(del);
      }
      const body = document.createElement("div");
      body.className = "comm-reply-body";
      body.textContent = String(r.text || "");
      item.append(head, body);
      container.append(item);
    });
  }

  function toggleRepliesPanel(doubtId) {
    const isOpen = openReplyIds.has(doubtId);
    if (isOpen) {
      openReplyIds.delete(doubtId);
      const unsub = replyUnsubs.get(doubtId);
      if (unsub) { unsub(); replyUnsubs.delete(doubtId); }
    } else {
      openReplyIds.add(doubtId);
      if (isCloudSignedIn() && !replyUnsubs.has(doubtId) && window.taskoraCloud?.watchDoubtReplies) {
        try {
          const unsub = window.taskoraCloud.watchDoubtReplies(
            doubtId,
            (items) => {
              repliesCache.set(doubtId, items);
              const box = $("commReplies-" + doubtId);
              if (box) {
                const container = box.firstElementChild;
                if (container) renderRepliesInto(container, doubtId, items, currentActor());
              }
              const safeId = typeof CSS !== "undefined" && CSS.escape ? CSS.escape(doubtId) : doubtId;
              const cntBtn = document.querySelector(`[data-comm-reply-count="${safeId}"]`);
              if (cntBtn) cntBtn.textContent = `💬 ${items.length} ${items.length === 1 ? "Reply" : "Replies"}`;
            },
            (err) => setStatus(friendlyFirestoreError(err, "Replies failed to load."), true)
          );
          replyUnsubs.set(doubtId, unsub);
        } catch (err) {
          setStatus(friendlyFirestoreError(err, "Could not open replies."), true);
        }
      }
    }
    const el = $("commReplies-" + doubtId);
    if (el) el.classList.toggle("open", openReplyIds.has(doubtId));
  }

  async function handleHelpfulToggle(doubtId) {
    if (!isCloudSignedIn()) {
      const actor = currentActor();
      liveDoubts = liveDoubts.map((d) => {
        if (d.id !== doubtId) return d;
        const list = Array.isArray(d.helpfulUids) ? [...d.helpfulUids] : [];
        const has = list.includes(actor.uid);
        const nextList = has ? list.filter((x) => x !== actor.uid) : [...list, actor.uid];
        const nextCount = Math.max(0, (Number(d.helpfulCount) || 0) + (has ? -1 : 1));
        return { ...d, helpfulUids: nextList, helpfulCount: nextCount };
      });
      savePreviewDoubts(liveDoubts);
      renderDoubts();
      return;
    }
    try {
      const res = await window.taskoraCloud.toggleDoubtHelpful(doubtId);
      if (res?.limitReached) showToast("Helpful vote limit (500) reached.");
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Could not update helpful vote."), true, 3500);
    }
  }

  async function handleAddReply(doubtId, text) {
    if (!isCloudSignedIn()) {
      const actor = currentActor();
      const reply = { id: "pr-" + Date.now(), uid: actor.uid, displayName: actor.displayName, initials: actor.initials, text, createdAt: Date.now() };
      liveDoubts = liveDoubts.map((d) => {
        if (d.id !== doubtId) return d;
        const next = [...(Array.isArray(d._replies) ? d._replies : []), reply];
        repliesCache.set(doubtId, next);
        return { ...d, _replies: next, replyCount: next.length };
      });
      savePreviewDoubts(liveDoubts);
      openReplyIds.add(doubtId);
      renderDoubts();
      showToast("Reply posted (preview)");
      return;
    }
    try {
      await window.taskoraCloud.addDoubtReply(doubtId, text);
      openReplyIds.add(doubtId);
      if (!replyUnsubs.has(doubtId)) toggleRepliesPanel(doubtId);
      showToast("Reply posted!");
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Reply failed to send."), true, 4000);
    }
  }

  /* ================= Delete Confirmation Dialog ================= */
  function openDeleteDialog(target) {
    pendingDelete = target;
    $("commDeleteTitle").textContent = target.kind === "reply" ? "Delete this reply?" : "Delete this doubt?";
    $("commDeleteDesc").textContent = target.kind === "reply"
      ? "This reply will be removed immediately for everyone."
      : "This doubt will be removed immediately for everyone.";
    const errEl = $("commDeleteError");
    errEl.hidden = true;
    errEl.textContent = "";
    const confirmBtn = $("commDeleteConfirm");
    confirmBtn.disabled = false;
    confirmBtn.textContent = "Delete";
    $("commDeleteDialog").classList.add("open");
    $("commDeleteDialog").setAttribute("aria-hidden", "false");
  }

  function closeDeleteDialog() {
    pendingDelete = null;
    $("commDeleteDialog")?.classList.remove("open");
    $("commDeleteDialog")?.setAttribute("aria-hidden", "true");
  }

  async function executeDelete() {
    if (!pendingDelete || deleting) return;
    deleting = true;
    const target = pendingDelete;
    const confirmBtn = $("commDeleteConfirm");
    const errEl = $("commDeleteError");
    confirmBtn.disabled = true;
    confirmBtn.textContent = "Deleting…";
    errEl.hidden = true;

    try {
      if (!isCloudSignedIn()) {
        if (target.kind === "doubt") {
          liveDoubts = liveDoubts.filter((d) => d.id !== target.doubtId);
          repliesCache.delete(target.doubtId);
          openReplyIds.delete(target.doubtId);
          savePreviewDoubts(liveDoubts);
        } else {
          liveDoubts = liveDoubts.map((d) => {
            if (d.id !== target.doubtId) return d;
            const next = (Array.isArray(d._replies) ? d._replies : []).filter((r) => r.id !== target.replyId);
            repliesCache.set(target.doubtId, next);
            return { ...d, _replies: next, replyCount: next.length };
          });
          savePreviewDoubts(liveDoubts);
        }
        renderDoubts();
        closeDeleteDialog();
        showToast("Deleted");
        return;
      }

      if (target.kind === "doubt") {
        await window.taskoraCloud.deleteDoubt(target.doubtId);
        liveDoubts = liveDoubts.filter((d) => d.id !== target.doubtId);
        olderDoubts = olderDoubts.filter((d) => d.id !== target.doubtId);
        const unsub = replyUnsubs.get(target.doubtId);
        if (unsub) { unsub(); replyUnsubs.delete(target.doubtId); }
        openReplyIds.delete(target.doubtId);
        repliesCache.delete(target.doubtId);
      } else {
        await window.taskoraCloud.deleteDoubtReply(target.doubtId, target.replyId);
        const next = (repliesCache.get(target.doubtId) || []).filter((r) => r.id !== target.replyId);
        repliesCache.set(target.doubtId, next);
      }
      renderDoubts();
      closeDeleteDialog();
      showToast("Deleted");
    } catch (err) {
      errEl.textContent = friendlyFirestoreError(err, "Delete failed. Please try again.");
      errEl.hidden = false;
      confirmBtn.disabled = false;
      confirmBtn.textContent = "Retry delete";
    } finally {
      deleting = false;
    }
  }

  /* ================= Image Compression (<canvas> max 1024px JPEG) ================= */
  function compressImage(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Could not read image file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("Invalid image file."));
        img.onload = () => {
          const maxDim = 1024;
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            const ratio = Math.min(maxDim / width, maxDim / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement("canvas");
          const ctx = canvas.getContext("2d");
          let dataUrl = "";
          let quality = 0.78;
          let scale = 1;
          for (let i = 0; i < 6; i++) {
            canvas.width = Math.max(1, Math.round(width * scale));
            canvas.height = Math.max(1, Math.round(height * scale));
            ctx.fillStyle = "#ffffff";
            ctx.fillRect(0, 0, canvas.width, canvas.height);
            ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
            dataUrl = canvas.toDataURL("image/jpeg", quality);
            if (dataUrl.length <= 220000) break;
            if (quality > 0.45) quality -= 0.14;
            else scale *= 0.8;
          }
          if (dataUrl.length > 245000) {
            reject(new Error("Photo is still too large after compression."));
            return;
          }
          resolve({ dataUrl, kb: Math.max(1, Math.round((dataUrl.length * 0.75) / 1024)) });
        };
        img.src = String(reader.result || "");
      };
      reader.readAsDataURL(file);
    });
  }

  /* ================= Ask Doubt Modal & Lightbox ================= */
  function openAskModal() {
    $("commAskError").hidden = true;
    $("commAskModal").classList.add("open");
    $("commAskModal").setAttribute("aria-hidden", "false");
    setTimeout(() => $("commDoubtText")?.focus(), 80);
  }

  function closeAskModal() {
    $("commAskModal")?.classList.remove("open");
    $("commAskModal")?.setAttribute("aria-hidden", "true");
  }

  function clearPendingPhoto() {
    pendingImageData = null;
    if ($("commDoubtPhotoInput")) $("commDoubtPhotoInput").value = "";
    if ($("commPhotoPreviewWrap")) $("commPhotoPreviewWrap").hidden = true;
    if ($("commRemovePhotoBtn")) $("commRemovePhotoBtn").hidden = true;
    if ($("commPhotoStatus")) $("commPhotoStatus").textContent = "Optional · auto-compressed";
  }

  function startCooldownButton() {
    const btn = $("commPostDoubtBtn");
    if (!btn) return;
    clearInterval(cooldownTimer);
    const tick = () => {
      const left = Math.ceil((lastDoubtPostAt + COOLDOWN_MS - Date.now()) / 1000);
      if (left <= 0) {
        clearInterval(cooldownTimer);
        btn.disabled = false;
        btn.textContent = "Post Doubt to Community →";
      } else {
        btn.disabled = true;
        btn.textContent = `Please wait ${left}s…`;
      }
    };
    tick();
    cooldownTimer = setInterval(tick, 400);
  }

  function openLightbox(src) {
    $("commLightboxImg").src = src;
    $("commImgLightbox").classList.add("open");
    $("commImgLightbox").setAttribute("aria-hidden", "false");
  }

  function closeLightbox() {
    $("commImgLightbox")?.classList.remove("open");
    $("commImgLightbox")?.setAttribute("aria-hidden", "true");
    if ($("commLightboxImg")) $("commLightboxImg").src = "";
  }

  /* ================= Tab 2: Group Live Study (6-Digit Room Code) ================= */
  function subscribeActiveRoom(roomId) {
    if (roomUnsub) { roomUnsub(); roomUnsub = null; }
    if (!isCloudSignedIn() || !roomId || !window.taskoraCloud?.watchStudyRoom) return;
    roomUnsub = window.taskoraCloud.watchStudyRoom(
      roomId,
      (room) => {
        if (!room) {
          saveActiveRoomPointer(null);
          if (insideRoomId === roomId) {
            showToast("This room is no longer available.");
            closeRoomOverlay(false);
          }
          renderStudyTab();
          return;
        }
        activeRoomData = room;
        activeRoomId = room.roomId || roomId;
        activeRoomCode = room.code || activeRoomCode;
        if (insideRoomId === activeRoomId) {
          insideRoomData = room;
          renderInsideRoom();
        }
        renderStudyTab();
      },
      (err) => {
        if (err?.code === "permission-denied") {
          saveActiveRoomPointer(null);
          if (insideRoomId === roomId) closeRoomOverlay(false);
          renderStudyTab();
          return;
        }
        setStatus(friendlyFirestoreError(err, "Room sync issue."), true, 4000);
      }
    );
  }

  function roomMembersArray(room) {
    const map = room?.members && typeof room.members === "object" ? room.members : {};
    return Object.entries(map).map(([uid, info]) => ({
      uid,
      name: String(info?.name || "Student").slice(0, 40),
      initials: String(info?.initials || "ST").slice(0, 2).toUpperCase(),
      color: /^#[0-9a-fA-F]{3,8}$/.test(info?.color || "") ? info.color : "#0284c7",
      isHost: uid === room?.hostUid
    }));
  }

  function renderMemberChips(container, members, showDot = false) {
    if (!container) return;
    container.replaceChildren();
    members.forEach((m) => {
      const chip = document.createElement("div");
      chip.className = "comm-member-chip";
      const av = document.createElement("div");
      av.className = "comm-avatar";
      av.style.background = m.color;
      av.textContent = m.initials;
      const name = document.createElement("span");
      name.textContent = m.name + (m.isHost ? " (Host)" : "");
      chip.append(av, name);
      if (showDot) {
        const dot = document.createElement("span");
        dot.className = "comm-live-dot";
        dot.style.width = "6px";
        dot.style.height = "6px";
        chip.append(dot);
      }
      container.append(chip);
    });
  }

  function renderStudyTab() {
    const activeCard = $("commActiveRoomCard");
    if (activeCard) {
      if (activeRoomData && /^\d{6}$/.test(activeRoomData.code)) {
        activeCard.hidden = false;
        const members = roomMembersArray(activeRoomData);
        $("commActiveCodeText").textContent = "CODE: " + formatCode(activeRoomData.code);
        $("commActiveRoomTitle").textContent = activeRoomData.name || "Study Room";
        const stateLabel = activeRoomData.timerRunning ? "Timer running" : `${activeRoomData.durationMin || 45}m Pomodoro`;
        $("commActiveRoomMeta").textContent = `${members.length} Member${members.length === 1 ? "" : "s"} • ${stateLabel}`;
        renderMemberChips($("commActiveRoomMembers"), members, false);
      } else {
        activeCard.hidden = true;
      }
    }

    const recentList = $("commRecentRoomsList");
    if (!recentList) return;
    recentList.replaceChildren();
    const recents = getRecentRooms().filter((r) => r.code !== activeRoomData?.code);
    if (!recents.length && !isCloudSignedIn()) {
      const pRooms = Object.values(loadPreviewRooms()).filter((r) => r.code !== activeRoomData?.code);
      pRooms.forEach((r) => recents.push({ roomId: r.roomId, code: r.code, name: r.name, durationMin: r.durationMin || 45, silentFocus: !!r.silentFocus }));
    }
    if (!recents.length) {
      const empty = document.createElement("p");
      empty.className = "comm-card-desc";
      empty.style.marginTop = "8px";
      empty.textContent = "Rooms you create or join appear here for quick rejoin.";
      recentList.append(empty);
      return;
    }
    recents.slice(0, 4).forEach((r) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "comm-recent-item";
      const left = document.createElement("div");
      const name = document.createElement("div");
      name.className = "comm-recent-name";
      name.textContent = r.name;
      const meta = document.createElement("div");
      meta.className = "comm-recent-meta";
      meta.textContent = `#${formatCode(r.code)} • ${r.durationMin || 45}m${r.silentFocus ? " • Silent" : ""}`;
      left.append(name, meta);
      const arrow = document.createElement("span");
      arrow.style.color = "var(--cm-accent-text)";
      arrow.style.fontWeight = "800";
      arrow.textContent = "→";
      btn.append(left, arrow);
      btn.onclick = () => joinRoomByCode(r.code);
      recentList.append(btn);
    });
  }

  function getDigitCode() {
    return Array.from(document.querySelectorAll("#commCodeInputs .comm-digit-box")).map((b) => b.value.replace(/\D/g, "")).join("");
  }

  function fillDigitBoxes(code) {
    const boxes = Array.from(document.querySelectorAll("#commCodeInputs .comm-digit-box"));
    String(code || "").replace(/\D/g, "").slice(0, 6).split("").forEach((ch, i) => {
      if (boxes[i]) boxes[i].value = ch;
    });
  }

  async function joinRoomByCode(code) {
    const joinErr = $("commJoinError");
    joinErr.hidden = true;
    const clean = String(code || "").replace(/\D/g, "");
    if (clean.length !== 6) {
      joinErr.textContent = "Please enter all 6 digits of the room code.";
      joinErr.hidden = false;
      return;
    }

    const btn = $("commJoinRoomBtn");
    btn.disabled = true;
    try {
      let room = null;
      if (!isCloudSignedIn()) {
        const previewRooms = loadPreviewRooms();
        room = previewRooms[clean] || null;
        if (!room) {
          joinErr.textContent = "Room code not found. Try 742901 or create a new room.";
          joinErr.hidden = false;
          return;
        }
        const actor = currentActor();
        if (!room.memberUids.includes(actor.uid)) {
          room.memberUids.push(actor.uid);
          room.members[actor.uid] = { name: actor.displayName, initials: actor.initials, color: actor.avatarColor, joinedAt: Date.now() };
          savePreviewRooms(previewRooms);
        }
      } else {
        room = await window.taskoraCloud.joinStudyRoom(clean);
        if (!room) {
          joinErr.textContent = `Room ${formatCode(clean)} does not exist. Check the code or create a new room.`;
          joinErr.hidden = false;
          return;
        }
      }
      saveActiveRoomPointer(room);
      rememberRecentRoom(room);
      fillDigitBoxes(clean);
      renderStudyTab();
      openRoomOverlay(room);
    } catch (err) {
      joinErr.textContent = friendlyFirestoreError(err, "Could not join room.");
      joinErr.hidden = false;
    } finally {
      btn.disabled = false;
    }
  }

  async function handleCreateRoom() {
    const nameInput = $("commCreateRoomName");
    const name = nameInput.value.trim() || "Ekavrit Focus Group";
    const pomoEnabled = $("commOptPomo").classList.contains("on");
    const chatEnabled = $("commOptChat").classList.contains("on");
    const silentFocus = $("commOptSilent").classList.contains("on");
    const btn = $("commCreateRoomBtn");
    btn.disabled = true;
    $("commJoinError").hidden = true;

    try {
      let room;
      if (!isCloudSignedIn()) {
        const actor = currentActor();
        const previewRooms = loadPreviewRooms();
        let code = "";
        do { code = String(Math.floor(100000 + Math.random() * 900000)); } while (previewRooms[code]);
        room = {
          roomId: "preview-" + code,
          code,
          name: name.slice(0, 40),
          hostUid: actor.uid,
          hostName: actor.displayName,
          pomoEnabled,
          chatEnabled,
          silentFocus,
          durationMin: createDuration,
          timerDurationSec: createDuration * 60,
          timerRemainingSec: createDuration * 60,
          timerRunning: false,
          timerEndsAt: null,
          memberUids: [actor.uid],
          members: { [actor.uid]: { name: actor.displayName, initials: actor.initials, color: actor.avatarColor, joinedAt: Date.now() } },
          _messages: [
            { id: "sys-" + Date.now(), uid: "system", displayName: "System", text: "🔥", type: "nudge", createdAt: Date.now() }
          ]
        };
        previewRooms[code] = room;
        savePreviewRooms(previewRooms);
      } else {
        room = await window.taskoraCloud.createStudyRoom({
          name,
          durationMin: createDuration,
          pomoEnabled,
          chatEnabled,
          silentFocus
        });
      }
      saveActiveRoomPointer(room);
      rememberRecentRoom(room);
      nameInput.value = "";
      fillDigitBoxes(room.code);
      renderStudyTab();
      copyCodeSafe(room.code);
      showToast(`Room created! Code: ${formatCode(room.code)}`);
      openRoomOverlay(room);
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Could not create study room."), true, 4500);
    } finally {
      btn.disabled = false;
    }
  }

  /* ================= Inside Private Study Room Overlay ================= */
  function computeRemainingSec(room) {
    if (!room) return 45 * 60;
    const total = Math.max(60, Math.min(7200, Number(room.timerDurationSec) || ((Number(room.durationMin) || 45) * 60)));
    if (room.timerRunning && typeof room.timerEndsAt === "number") {
      return Math.max(0, Math.min(total, Math.ceil((room.timerEndsAt - Date.now()) / 1000)));
    }
    const rem = Number(room.timerRemainingSec);
    return Number.isFinite(rem) ? Math.max(0, Math.min(rem, total)) : total;
  }

  function updateTimerDisplay() {
    if (!insideRoomData) return;
    const total = Number(insideRoomData.timerDurationSec) || ((Number(insideRoomData.durationMin) || 45) * 60);
    const left = computeRemainingSec(insideRoomData);
    const m = String(Math.floor(left / 60)).padStart(2, "0");
    const s = String(left % 60).padStart(2, "0");
    $("commTimerDisplay").textContent = `${m}:${s}`;
    $("commTimerFill").style.width = `${total > 0 ? Math.min(100, (left / total) * 100) : 0}%`;
    $("commTimerStartBtn").textContent = insideRoomData.timerRunning && left > 0 ? "⏸ Pause" : "▶ Start";
    if (insideRoomData.timerRunning && left === 0) {
      clearInterval(timerTick);
      timerTick = null;
      if (insideRoomData.hostUid === currentActor().uid) {
        updateRoomPatch({ timerRunning: false, timerRemainingSec: 0, timerEndsAt: null });
      }
      showToast("Pomodoro session complete! 🎉");
    }
  }

  function startTimerTicker() {
    clearInterval(timerTick);
    timerTick = null;
    updateTimerDisplay();
    if (insideRoomData?.timerRunning) {
      timerTick = setInterval(updateTimerDisplay, 500);
    }
  }

  function renderInsideRoom() {
    const room = insideRoomData;
    if (!room) return;
    const actor = currentActor();
    const isHost = room.hostUid === actor.uid;
    const members = roomMembersArray(room);

    $("commInsideRoomName").textContent = room.name || "Study Room";
    $("commInsideMemberCount").textContent = `${members.length} studying live`;
    $("commInsideCopyCode").textContent = formatCode(room.code);
    renderMemberChips($("commInsideMembersRow"), members, true);

    $("commTimerCard").hidden = room.pomoEnabled === false;
    $("commTimerHostControls").hidden = !isHost;
    $("commTimerGuestHint").hidden = isHost;
    $("commInsideSilentToggle").hidden = !isHost;

    document.querySelectorAll(".comm-inside-dur").forEach((b) => {
      b.classList.toggle("active", Number(b.dataset.commMin) === Number(room.durationMin));
    });

    const silentBtn = $("commInsideSilentToggle");
    silentBtn.classList.toggle("on", !!room.silentFocus);
    silentBtn.textContent = room.silentFocus ? "🔇 Silent Focus: ON" : "🔇 Silent Focus: OFF";

    const chatForm = $("commRoomChatForm");
    const nudgeBar = $("commSilentNudgeBar");
    const disabledNote = $("commChatDisabledNote");
    const badge = $("commChatModeBadge");

    if (room.silentFocus) {
      chatForm.hidden = true;
      nudgeBar.classList.add("show");
      disabledNote.hidden = true;
      badge.textContent = "Silent Nudges Only";
    } else if (room.chatEnabled === false) {
      chatForm.hidden = true;
      nudgeBar.classList.remove("show");
      disabledNote.hidden = false;
      badge.textContent = "Chat Paused";
    } else {
      chatForm.hidden = false;
      nudgeBar.classList.remove("show");
      disabledNote.hidden = true;
      badge.textContent = "Live Chat Active";
    }

    renderRoomMessages();
    startTimerTicker();
  }

  function renderRoomMessages() {
    const feed = $("commRoomChatFeed");
    if (!feed) return;
    const actor = currentActor();
    feed.replaceChildren();
    if (!roomMessages.length) {
      const empty = document.createElement("div");
      empty.className = "comm-card-desc";
      empty.style.textAlign = "center";
      empty.style.margin = "auto";
      empty.textContent = "Say hello to your study group!";
      feed.append(empty);
      return;
    }
    roomMessages.forEach((m) => {
      const bubble = document.createElement("div");
      if (m.type === "nudge") {
        bubble.className = "comm-chat-msg nudge";
        const emoji = ALLOWED_NUDGES.includes(m.text) ? m.text : "✨";
        bubble.textContent = `${String(m.displayName || "Student")} sent ${emoji}`;
      } else {
        const isMe = m.uid === actor.uid;
        bubble.className = "comm-chat-msg " + (isMe ? "me" : "other");
        if (!isMe) {
          const sender = document.createElement("div");
          sender.className = "comm-chat-sender";
          sender.textContent = String(m.displayName || "Student");
          bubble.append(sender);
        }
        const text = document.createElement("div");
        text.textContent = String(m.text || "");
        bubble.append(text);
      }
      feed.append(bubble);
    });
    feed.scrollTop = feed.scrollHeight;
  }

  function openRoomOverlay(room) {
    insideRoomId = room.roomId || room.code;
    insideRoomData = room;
    $("commRoomOverlay").classList.add("open");
    $("commRoomOverlay").setAttribute("aria-hidden", "false");

    if (roomMsgsUnsub) { roomMsgsUnsub(); roomMsgsUnsub = null; }
    if (!isCloudSignedIn()) {
      roomMessages = Array.isArray(room._messages) ? room._messages : [];
      renderInsideRoom();
      return;
    }
    subscribeActiveRoom(insideRoomId);
    try {
      roomMsgsUnsub = window.taskoraCloud.watchRoomMessages(
        insideRoomId,
        (msgs) => {
          roomMessages = Array.isArray(msgs) ? msgs : [];
          renderRoomMessages();
        },
        (err) => setStatus(friendlyFirestoreError(err, "Room chat failed to load."), true, 3500)
      );
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Could not connect to room chat."), true, 3500);
    }
    renderInsideRoom();
  }

  async function closeRoomOverlay(removeMembership = true) {
    const rid = insideRoomId;
    const isHostLeaving = insideRoomData?.hostUid === currentActor().uid;
    clearInterval(timerTick);
    timerTick = null;
    if (roomMsgsUnsub) { roomMsgsUnsub(); roomMsgsUnsub = null; }
    insideRoomId = null;
    insideRoomData = null;
    roomMessages = [];
    $("commRoomOverlay")?.classList.remove("open");
    $("commRoomOverlay")?.setAttribute("aria-hidden", "true");

    if (removeMembership && rid) {
      if (isCloudSignedIn()) {
        if (!isHostLeaving) {
          if (roomUnsub) { roomUnsub(); roomUnsub = null; }
          saveActiveRoomPointer(null);
          window.taskoraCloud?.leaveStudyRoom?.(rid).catch(() => {});
        }
      }
      renderStudyTab();
    }
  }

  async function updateRoomPatch(patch) {
    if (!insideRoomData) return;
    if (!isCloudSignedIn()) {
      const previewRooms = loadPreviewRooms();
      const target = previewRooms[insideRoomData.code];
      if (!target) return;
      Object.assign(target, patch);
      insideRoomData = { ...target };
      activeRoomData = insideRoomData;
      savePreviewRooms(previewRooms);
      renderInsideRoom();
      renderStudyTab();
      return;
    }
    try {
      await window.taskoraCloud.updateStudyRoomState(insideRoomData.roomId, patch);
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Only the host can update room controls."), true, 3500);
    }
  }

  async function sendRoomMsg(text, type = "chat") {
    if (!insideRoomData) return;
    if (type === "nudge" && !ALLOWED_NUDGES.includes(text)) return;
    if (!isCloudSignedIn()) {
      const actor = currentActor();
      const previewRooms = loadPreviewRooms();
      const target = previewRooms[insideRoomData.code];
      if (!target) return;
      target._messages = Array.isArray(target._messages) ? target._messages : [];
      target._messages.push({ id: "pm-" + Date.now(), uid: actor.uid, displayName: actor.displayName, text, type, createdAt: Date.now() });
      roomMessages = target._messages;
      savePreviewRooms(previewRooms);
      renderRoomMessages();
      return;
    }
    try {
      await window.taskoraCloud.sendRoomMessage(insideRoomData.roomId, { text, type });
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Message could not be sent."), true, 3500);
    }
  }

  /* ================= Event Wiring ================= */
  $("communityHomeBtn")?.addEventListener("click", openCommunity, true);
  $("commBackBtn")?.addEventListener("click", goBack);
  $("commLoginBtn")?.addEventListener("click", () => window.dispatchEvent(new Event("taskora-open-login")));
  $("commTabDoubts")?.addEventListener("click", () => switchTab("doubts"));
  $("commTabStudy")?.addEventListener("click", () => switchTab("study"));

  $("commDoubtSearch")?.addEventListener("input", (e) => {
    searchQuery = e.target.value || "";
    renderDoubts();
  });

  document.querySelectorAll("#commSubjectFilters .comm-filter-chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      subjectFilter = chip.dataset.commSubj || "All";
      document.querySelectorAll("#commSubjectFilters .comm-filter-chip").forEach((c) => c.classList.toggle("active", c === chip));
      renderDoubts();
    });
  });

  $("commLoadOlderBtn")?.addEventListener("click", async () => {
    if (!lastCursorDoc || !window.taskoraCloud?.loadOlderDoubts) return;
    const btn = $("commLoadOlderBtn");
    btn.disabled = true;
    btn.textContent = "Loading…";
    try {
      const res = await window.taskoraCloud.loadOlderDoubts(lastCursorDoc, 20);
      olderDoubts = [...olderDoubts, ...(res.items || [])];
      lastCursorDoc = res.lastDoc || lastCursorDoc;
      hasMoreDoubts = !!res.hasMore;
      renderDoubts();
    } catch (err) {
      setStatus(friendlyFirestoreError(err, "Could not load older doubts."), true, 3500);
    } finally {
      btn.disabled = false;
      btn.textContent = "Load older doubts";
    }
  });

  // Ask Doubt modal
  $("commOpenAskBtn")?.addEventListener("click", openAskModal);
  $("commCloseAskBtn")?.addEventListener("click", closeAskModal);
  $("commAskModal")?.addEventListener("click", (e) => { if (e.target === $("commAskModal")) closeAskModal(); });
  $("commRemovePhotoBtn")?.addEventListener("click", clearPendingPhoto);

  $("commDoubtPhotoInput")?.addEventListener("change", async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    $("commPhotoStatus").textContent = "Compressing…";
    try {
      const res = await compressImage(file);
      pendingImageData = res.dataUrl;
      $("commPhotoPreview").src = res.dataUrl;
      $("commPhotoPreviewWrap").hidden = false;
      $("commRemovePhotoBtn").hidden = false;
      $("commPhotoStatus").textContent = `Ready · ${res.kb} KB`;
    } catch (err) {
      clearPendingPhoto();
      $("commAskError").textContent = err.message || "Could not compress image.";
      $("commAskError").hidden = false;
    }
  });

  $("commAskForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = $("commAskError");
    errEl.hidden = true;
    if (Date.now() - lastDoubtPostAt < COOLDOWN_MS) {
      startCooldownButton();
      return;
    }
    const subject = $("commDoubtSubject").value || "General";
    const text = $("commDoubtText").value.trim();
    if (!text) return;

    const btn = $("commPostDoubtBtn");
    btn.disabled = true;
    btn.textContent = "Posting…";
    try {
      if (!isCloudSignedIn()) {
        const actor = currentActor();
        const item = {
          id: "pd-" + Date.now(),
          uid: actor.uid,
          displayName: actor.displayName,
          initials: actor.initials,
          avatarColor: actor.avatarColor,
          subject,
          text,
          imageData: pendingImageData,
          helpfulUids: [],
          helpfulCount: 0,
          replyCount: 0,
          createdAt: Date.now(),
          _replies: []
        };
        liveDoubts = [item, ...liveDoubts];
        repliesCache.set(item.id, []);
        savePreviewDoubts(liveDoubts);
      } else {
        await window.taskoraCloud.createDoubt({ subject, text, imageData: pendingImageData });
      }
      lastDoubtPostAt = Date.now();
      $("commDoubtText").value = "";
      clearPendingPhoto();
      closeAskModal();
      switchTab("doubts");
      renderDoubts();
      startCooldownButton();
      showToast(isCloudSignedIn() ? "Doubt posted!" : "Doubt posted (preview)");
    } catch (err) {
      errEl.textContent = friendlyFirestoreError(err, "Could not post doubt.");
      errEl.hidden = false;
      btn.disabled = false;
      btn.textContent = "Post Doubt to Community →";
    }
  });

  // Delete dialog & lightbox
  $("commDeleteCancel")?.addEventListener("click", () => { if (!deleting) closeDeleteDialog(); });
  $("commDeleteConfirm")?.addEventListener("click", executeDelete);
  $("commDeleteDialog")?.addEventListener("click", (e) => { if (e.target === $("commDeleteDialog") && !deleting) closeDeleteDialog(); });
  $("commCloseLightbox")?.addEventListener("click", closeLightbox);
  $("commImgLightbox")?.addEventListener("click", (e) => { if (e.target === $("commImgLightbox")) closeLightbox(); });

  // 6-digit code inputs (auto-advance, backspace, full paste)
  const digitBoxes = Array.from(document.querySelectorAll("#commCodeInputs .comm-digit-box"));
  digitBoxes.forEach((box, idx) => {
    box.addEventListener("input", (e) => {
      const val = e.target.value.replace(/\D/g, "");
      e.target.value = val.slice(0, 1);
      $("commJoinError").hidden = true;
      if (val && idx < 5) digitBoxes[idx + 1].focus();
    });
    box.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !box.value && idx > 0) digitBoxes[idx - 1].focus();
      else if (e.key === "Enter") $("commJoinRoomBtn").click();
    });
    box.addEventListener("paste", (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData).getData("text").replace(/\D/g, "").slice(0, 6);
      fillDigitBoxes(pasted);
      digitBoxes[Math.min(pasted.length, 5)]?.focus();
      $("commJoinError").hidden = true;
    });
  });

  $("commJoinRoomBtn")?.addEventListener("click", () => joinRoomByCode(getDigitCode()));

  // Create room toggles & duration
  ["commOptPomo", "commOptChat", "commOptSilent"].forEach((id) => {
    $(id)?.addEventListener("click", () => {
      const el = $(id);
      const next = !el.classList.contains("on");
      el.classList.toggle("on", next);
      el.setAttribute("aria-pressed", String(next));
    });
  });
  document.querySelectorAll("#commCreateDurRow .comm-dur-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      createDuration = Number(btn.dataset.commMin) || 45;
      document.querySelectorAll("#commCreateDurRow .comm-dur-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });
  $("commCreateRoomBtn")?.addEventListener("click", handleCreateRoom);
  $("commCopyActiveCode")?.addEventListener("click", () => { if (activeRoomData?.code) copyCodeSafe(activeRoomData.code); });
  $("commEnterRoomBtn")?.addEventListener("click", () => {
    if (!activeRoomData) return;
    const uid = currentActor().uid;
    const isMember = (Array.isArray(activeRoomData.memberUids) && activeRoomData.memberUids.includes(uid)) || activeRoomData.hostUid === uid;
    if (!isMember) joinRoomByCode(activeRoomData.code);
    else openRoomOverlay(activeRoomData);
  });

  // Inside study room overlay controls
  $("commLeaveRoomBtn")?.addEventListener("click", () => closeRoomOverlay(true));
  $("commInsideCopyCode")?.addEventListener("click", () => { if (insideRoomData?.code) copyCodeSafe(insideRoomData.code); });

  $("commTimerStartBtn")?.addEventListener("click", () => {
    if (!insideRoomData) return;
    if (insideRoomData.timerRunning) {
      const rem = computeRemainingSec(insideRoomData);
      updateRoomPatch({ timerRunning: false, timerRemainingSec: rem, timerEndsAt: null });
    } else {
      let rem = computeRemainingSec(insideRoomData);
      if (rem <= 0) rem = Number(insideRoomData.timerDurationSec) || ((Number(insideRoomData.durationMin) || 45) * 60);
      updateRoomPatch({ timerRunning: true, timerRemainingSec: rem, timerEndsAt: Date.now() + rem * 1000 });
    }
  });

  $("commTimerResetBtn")?.addEventListener("click", () => {
    if (!insideRoomData) return;
    const total = (Number(insideRoomData.durationMin) || 45) * 60;
    updateRoomPatch({ timerDurationSec: total, timerRemainingSec: total, timerRunning: false, timerEndsAt: null });
  });

  document.querySelectorAll(".comm-inside-dur").forEach((btn) => {
    btn.addEventListener("click", () => {
      const mins = Number(btn.dataset.commMin) || 45;
      updateRoomPatch({ durationMin: mins, timerDurationSec: mins * 60, timerRemainingSec: mins * 60, timerRunning: false, timerEndsAt: null });
    });
  });

  $("commInsideSilentToggle")?.addEventListener("click", () => {
    if (!insideRoomData) return;
    updateRoomPatch({ silentFocus: !insideRoomData.silentFocus });
  });

  $("commRoomChatForm")?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const inp = $("commRoomChatInput");
    const txt = inp.value.trim();
    if (!txt) return;
    inp.value = "";
    await sendRoomMsg(txt, "chat");
  });

  document.querySelectorAll(".comm-nudge-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      sendRoomMsg(btn.dataset.commNudge || "", "nudge");
    });
  });

  // Browser Back restores Community overlays using their owning cleanup functions.
  window.addEventListener("taskora-history-pop", (event) => {
    const state = event.detail?.state || {};
    const overlays = Array.isArray(state.overlays) ? state.overlays : [];
    if (insideRoomId && !overlays.includes("commRoomOverlay")) closeRoomOverlay(false);
    if (!overlays.includes("commAskModal")) closeAskModal();
    if (!overlays.includes("commImgLightbox")) closeLightbox();
    if (!overlays.includes("commDeleteDialog")) closeDeleteDialog();
    if (state.nested === "commTabDoubts" || state.nested === "commTabStudy") $(state.nested)?.click();
  });

  // React to Firebase Auth state changes cleanly
  window.addEventListener("taskora-auth-state", () => {
    if (community.classList.contains("active")) {
      activateDataMode();
    } else if (!isCloudSignedIn()) {
      cleanupCloudListeners();
      activeRoomId = "";
      activeRoomCode = "";
      activeRoomData = null;
      closeRoomOverlay(false);
    }
  });

  window.addEventListener("taskora-cloud-loaded", () => {
    if (community.classList.contains("active")) activateDataMode();
  });
})();