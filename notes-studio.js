/* ============================================================================
   EKAVRIT — Notes ("Studio Notebook × Glass Canvas" Glass SaaS)
   Wires seamlessly to window.taskoraNotes (taskora-screens.js) so existing
   localStorage, Firebase cloud sync, deletedNotes tombstones, search, filter,
   pinning, and navigation stay 100% intact. Zero demo/seed data.
   ============================================================================ */
(() => {
  "use strict";

  const SVG_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
  const SVG_BACK_LG = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
  const SVG_SEARCH = '<svg class="sn-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';
  const SVG_PIN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="17" x2="12" y2="22"/><path d="M5 17h14v-1.76a2 2 0 0 0-1.11-1.79l-1.78-.9A2 2 0 0 1 15 10.76V6h1a2 2 0 0 0 0-4H8a2 2 0 0 0 0 4h1v4.76a2 2 0 0 1-1.11 1.79l-1.78.9A2 2 0 0 0 5 15.24Z"/></svg>';
  const SVG_TRASH = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/></svg>';
  const SVG_EDIT = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
  const SVG_COMF = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="6" rx="2"/><rect x="3" y="14" width="18" height="6" rx="2"/></svg>';
  const SVG_COMP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="6" x2="20" y2="6"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="18" x2="20" y2="18"/></svg>';
  const SVG_NOTE_EMPTY = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>';
  const SVG_PLUS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';

  const ACCENT_PALETTE = [
    { name: "Emerald", hex: "#34d399" },
    { name: "Amber", hex: "#fbbf24" },
    { name: "Sky", hex: "#38bdf8" },
    { name: "Rose", hex: "#fb7185" },
    { name: "Violet", hex: "#a78bfa" }
  ];
  const VALID_COLORS = new Set(ACCENT_PALETTE.map((c) => c.hex.toLowerCase()));
  const DENSITY_KEY = "ek_notes_compact_v1";

  const $ = (id) => document.getElementById(id);
  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function countWords(text) {
    const clean = String(text || "").trim();
    return clean ? clean.split(/\s+/).length : 0;
  }

  function safeColor(hex) {
    const c = String(hex || "").toLowerCase();
    return VALID_COLORS.has(c) ? c : "#34d399";
  }

  function formatTimestamp(ts) {
    const num = Number(ts);
    if (!Number.isFinite(num) || num <= 0) return "";
    const d = new Date(num);
    const now = new Date();
    const todayKey = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const yest = new Date(now);
    yest.setDate(now.getDate() - 1);
    const yestKey = `${yest.getFullYear()}-${yest.getMonth()}-${yest.getDate()}`;
    const dKey = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

    if (dKey === todayKey) {
      let h = d.getHours();
      const m = String(d.getMinutes()).padStart(2, "0");
      const ap = h >= 12 ? "PM" : "AM";
      h = h % 12 || 12;
      return `Today, ${h}:${m} ${ap}`;
    }
    if (dKey === yestKey) return "Yesterday";
    return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short" }).format(d);
  }

  function getNotes() {
    if (window.taskoraNotes?.getNotes) return window.taskoraNotes.getNotes();
    try {
      const parsed = JSON.parse(localStorage.getItem("taskora-screens-v1") || "{}");
      return Array.isArray(parsed.notes) ? parsed.notes : [];
    } catch {
      return [];
    }
  }

  let activeFilter = "All";
  let searchTerm = "";
  let compactMode = (() => {
    try { return localStorage.getItem(DENSITY_KEY) === "1"; } catch { return false; }
  })();
  let editingId = null;
  let draft = { tag: "Study", pinned: false, color: "#34d399" };
  let undoEntry = null;
  let toastTimer = null;
  let closeTimer = null;

  let view = null;
  let fab = null;
  let canvas = null;
  let toastEl = null;

  function showToast(msg, entry = null) {
    if (!toastEl) return;
    undoEntry = entry;
    const msgEl = $("ekNotesToastMsg");
    const undoBtn = $("ekNotesUndoBtn");
    if (msgEl) msgEl.textContent = msg;
    if (undoBtn) undoBtn.hidden = !entry;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      toastEl?.classList.remove("show");
      undoEntry = null;
    }, entry ? 5000 : 2200);
  }

  function hideToast() {
    clearTimeout(toastTimer);
    toastEl?.classList.remove("show");
    undoEntry = null;
  }

  function syncFabVisibility() {
    if (!fab || !view) return;
    const show = view.classList.contains("active") && (!canvas || canvas.hidden);
    fab.hidden = !show;
  }

  function renderList() {
    const host = $("ekNotesHost");
    if (!host) return;
    const allNotes = getNotes();
    const total = allNotes.length;
    const pinnedCount = allNotes.filter((n) => !!n.pinned).length;

    const countPill = $("ekNotesCountPill");
    if (countPill) {
      countPill.textContent = `${total} ${total === 1 ? "note" : "notes"} • ${pinnedCount} pinned`;
    }

    const densityBtn = $("ekNotesDensityBtn");
    if (densityBtn) {
      densityBtn.innerHTML = compactMode ? SVG_COMF : SVG_COMP;
      densityBtn.title = compactMode ? "Switch to Comfortable view" : "Switch to Compact view";
      densityBtn.setAttribute("aria-pressed", String(compactMode));
    }

    const q = searchTerm.trim().toLowerCase();
    const filtered = allNotes
      .filter((n) => {
        if (activeFilter === "Pinned" && !n.pinned) return false;
        if (activeFilter === "Study" && (n.tag || "Study") !== "Study") return false;
        if (activeFilter === "Ideas" && (n.tag || "Study") !== "Ideas") return false;
        if (q) {
          const hay = `${n.title || ""} ${n.body || ""}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => Number(!!b.pinned) - Number(!!a.pinned) || (Number(b.updated || b.created) || 0) - (Number(a.updated || a.created) || 0));

    if (!filtered.length) {
      const emptyTitle = q ? "No matching notes" : (activeFilter === "Pinned" ? "No pinned notes yet" : "No notes yet");
      const emptySub = q
        ? "Try another keyword or clear your search."
        : (activeFilter === "Pinned" ? "Tap the pin icon on any note to keep it at the top." : "Tap + to start writing");
      host.innerHTML = `
        <div class="sn-empty">
          <div class="sn-empty-icon">${SVG_NOTE_EMPTY}</div>
          <h2 class="sn-empty-title">${emptyTitle}</h2>
          <p class="sn-empty-sub">${emptySub}</p>
        </div>
      `;
      return;
    }

    host.innerHTML = `
      <div class="sn-list${compactMode ? " is-compact" : ""}">
        ${filtered.map((n) => {
          const idAttr = esc(n.id);
          const color = safeColor(n.color);
          const words = countWords(n.body);
          const stamp = formatTimestamp(n.updated || n.created);
          const isPinned = !!n.pinned;
          return `
            <article class="sn-card${isPinned ? " is-pinned" : ""}" data-sn-open="${idAttr}">
              <div class="sn-spine" style="background:${color};box-shadow:0 0 12px ${color};" aria-hidden="true"></div>
              <div class="sn-top-row">
                <div class="sn-meta-left">
                  <span class="sn-cat-pill">${esc(n.tag || "Study")}</span>
                  ${stamp ? `<span class="sn-time">${esc(stamp)}</span>` : ""}
                </div>
                <button type="button" class="sn-pin-btn${isPinned ? " active" : ""}" data-sn-pin="${idAttr}" title="${isPinned ? "Unpin note" : "Pin note"}" aria-label="${isPinned ? "Unpin note" : "Pin note"}" aria-pressed="${isPinned}">
                  ${SVG_PIN}
                </button>
              </div>
              <h2 class="sn-card-title">${esc(n.title || "Untitled Note")}</h2>
              ${n.body ? `<p class="sn-preview">${esc(n.body)}</p>` : ""}
              <div class="sn-foot">
                <span class="sn-word-pill">${words} ${words === 1 ? "word" : "words"}</span>
                <span class="sn-edit-hint">${SVG_EDIT}<span>Tap to edit</span></span>
              </div>
            </article>
          `;
        }).join("")}
      </div>
    `;

    host.querySelectorAll("[data-sn-open]").forEach((card) => {
      card.addEventListener("click", () => {
        const target = getNotes().find((n) => String(n.id) === String(card.dataset.snOpen));
        if (target) openCanvas(target);
      });
    });

    host.querySelectorAll("[data-sn-pin]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const updated = window.taskoraNotes?.togglePin?.(btn.dataset.snPin);
        if (updated) {
          renderList();
          showToast(updated.pinned ? "Note pinned to top" : "Note unpinned");
        }
      });
    });
  }

  function renderColorDots() {
    const dotsHost = $("ekGcColorDots");
    if (!dotsHost) return;
    dotsHost.innerHTML = ACCENT_PALETTE.map((c) => `
      <button type="button" class="gc-dot-btn${draft.color === c.hex ? " active" : ""}" data-gc-hex="${c.hex}" style="background:${c.hex};color:${c.hex};" title="${c.name}" aria-label="${c.name} accent" aria-pressed="${draft.color === c.hex}"></button>
    `).join("");

    dotsHost.querySelectorAll("[data-gc-hex]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.color = btn.dataset.gcHex;
        syncCanvasTint();
        renderColorDots();
      });
    });
  }

  function syncCanvasTint() {
    const ambient = $("ekGcAmbient");
    const divider = $("ekGcDivider");
    if (ambient) ambient.style.background = `radial-gradient(circle, ${draft.color} 0%, transparent 72%)`;
    if (divider) divider.style.background = `linear-gradient(90deg, ${draft.color} 0%, color-mix(in srgb, var(--ns-border) 50%, transparent) 100%)`;
  }

  function syncLiveStats() {
    const bodyEl = $("ekGcBody");
    const pill = $("ekGcStatsPill");
    if (!bodyEl || !pill) return;
    const text = bodyEl.value;
    const words = countWords(text);
    pill.textContent = `${words} ${words === 1 ? "word" : "words"} • ${text.length} chars`;
  }

  function syncCanvasMeta() {
    const pinBtn = $("ekGcPinBtn");
    const delBtn = $("ekGcDelBtn");
    if (pinBtn) {
      pinBtn.classList.toggle("is-pinned", !!draft.pinned);
      pinBtn.setAttribute("aria-pressed", String(!!draft.pinned));
    }
    if (delBtn) delBtn.hidden = editingId === null;
    canvas?.querySelectorAll("[data-gc-cat]").forEach((b) => {
      const on = b.dataset.gcCat === draft.tag;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    syncCanvasTint();
    renderColorDots();
    syncLiveStats();
  }

  function openCanvas(note = null) {
    if (!canvas) return;
    clearTimeout(closeTimer);
    if (note) {
      editingId = note.id;
      draft = {
        tag: ["Study", "Ideas", "Personal"].includes(note.tag) ? note.tag : "Study",
        pinned: !!note.pinned,
        color: safeColor(note.color)
      };
      $("ekGcStatus").textContent = "Editing";
      $("ekGcTitle").value = note.title || "";
      $("ekGcBody").value = note.body || "";
    } else {
      editingId = null;
      draft = {
        tag: activeFilter === "Ideas" ? "Ideas" : "Study",
        pinned: activeFilter === "Pinned",
        color: "#34d399"
      };
      $("ekGcStatus").textContent = "New Note";
      $("ekGcTitle").value = "";
      $("ekGcBody").value = "";
    }

    syncCanvasMeta();
    canvas.hidden = false;
    canvas.setAttribute("aria-hidden", "false");
    syncFabVisibility();
    requestAnimationFrame(() => {
      requestAnimationFrame(() => canvas.classList.add("open"));
    });
    if (!note) setTimeout(() => $("ekGcTitle")?.focus(), 260);
  }

  function closeCanvas() {
    if (!canvas) return;
    canvas.classList.remove("open");
    canvas.setAttribute("aria-hidden", "true");
    clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      if (!canvas.classList.contains("open")) {
        canvas.hidden = true;
        syncFabVisibility();
      }
    }, 260);
  }

  function buildUI() {
    view = $("notesPanel");
    if (!view || view.dataset.ekNotesReady === "1") return;
    view.dataset.ekNotesReady = "1";
    view.classList.add("ek-notes-view");

    // Clean up any stale portals
    ["ekNotesFab", "ekNotesCanvas", "ekNotesToast"].forEach((id) => $(id)?.remove());

    const root = document.createElement("div");
    root.id = "ekNotesRoot";
    root.className = "sn-root";
    root.innerHTML = `
      <div class="sn-top-bar">
        <button type="button" class="sn-back-pill" id="ekNotesBack">
          ${SVG_BACK}
          <span>Back</span>
        </button>
      </div>

      <header class="sn-header">
        <div>
          <p class="sn-eyebrow">IDEAS WORTH KEEPING</p>
          <h1 class="sn-title">Notes</h1>
        </div>
        <span class="sn-count-pill" id="ekNotesCountPill">0 notes • 0 pinned</span>
      </header>

      <div class="sn-search-row">
        <div class="sn-search-box">
          ${SVG_SEARCH}
          <input type="text" id="ekNotesSearch" class="sn-search-input" placeholder="Search your notes..." autocomplete="off" aria-label="Search your notes" />
          <button type="button" class="sn-search-clear" id="ekNotesSearchClear" aria-label="Clear search" hidden>×</button>
        </div>
        <button type="button" class="sn-density-btn" id="ekNotesDensityBtn" aria-label="Toggle note density"></button>
      </div>

      <div class="sn-filter-row" role="tablist" aria-label="Filter notes">
        <button type="button" class="sn-filter-pill active" data-sn-filter="All" role="tab" aria-selected="true">All</button>
        <button type="button" class="sn-filter-pill" data-sn-filter="Pinned" role="tab" aria-selected="false">Pinned</button>
        <button type="button" class="sn-filter-pill" data-sn-filter="Study" role="tab" aria-selected="false">Study</button>
        <button type="button" class="sn-filter-pill" data-sn-filter="Ideas" role="tab" aria-selected="false">Ideas</button>
      </div>

      <section id="ekNotesHost" aria-label="Notes list"></section>
    `;
    view.prepend(root);

    // Root-level floating "+" FAB
    fab = document.createElement("button");
    fab.type = "button";
    fab.id = "ekNotesFab";
    fab.className = "ek-notes-fab";
    fab.setAttribute("aria-label", "Create new note");
    fab.title = "New Note";
    fab.hidden = true;
    fab.innerHTML = SVG_PLUS;
    document.body.append(fab);

    // Root-level Glass Canvas full-screen writing studio overlay
    canvas = document.createElement("div");
    canvas.id = "ekNotesCanvas";
    canvas.className = "ek-notes-portal";
    canvas.setAttribute("role", "dialog");
    canvas.setAttribute("aria-modal", "true");
    canvas.setAttribute("aria-hidden", "true");
    canvas.setAttribute("aria-label", "Note editor");
    canvas.hidden = true;
    canvas.innerHTML = `
      <div class="gc-ambient" id="ekGcAmbient" aria-hidden="true"></div>

      <header class="gc-header">
        <div class="gc-head-left">
          <button type="button" class="gc-circle-btn" id="ekGcCloseBtn" aria-label="Close editor">${SVG_BACK_LG}</button>
          <span class="gc-status" id="ekGcStatus">New Note</span>
        </div>
        <div class="gc-head-right">
          <button type="button" class="gc-circle-btn" id="ekGcPinBtn" title="Pin note" aria-label="Pin note" aria-pressed="false">${SVG_PIN}</button>
          <button type="button" class="gc-circle-btn is-danger" id="ekGcDelBtn" title="Delete note" aria-label="Delete note" hidden>${SVG_TRASH}</button>
          <button type="button" class="gc-save-btn" id="ekGcSaveBtn">Save</button>
        </div>
      </header>

      <div class="gc-meta-strip">
        <div class="gc-cats" role="group" aria-label="Note category">
          <button type="button" class="gc-cat-btn active" data-gc-cat="Study" aria-pressed="true">Study</button>
          <button type="button" class="gc-cat-btn" data-gc-cat="Ideas" aria-pressed="false">Ideas</button>
          <button type="button" class="gc-cat-btn" data-gc-cat="Personal" aria-pressed="false">Personal</button>
        </div>
        <div class="gc-dots" id="ekGcColorDots" role="group" aria-label="Accent spine color"></div>
      </div>

      <div class="gc-writing">
        <input type="text" id="ekGcTitle" class="gc-title-input" maxlength="100" placeholder="Note title..." autocomplete="off" aria-label="Note title" />
        <div class="gc-divider" id="ekGcDivider" aria-hidden="true"></div>
        <textarea id="ekGcBody" class="gc-body-input" maxlength="10000" placeholder="Start writing your notes, formulas, or ideas..." aria-label="Note body"></textarea>
      </div>

      <div class="gc-toolbar">
        <div class="gc-fmt-scroll" role="group" aria-label="Quick formatting">
          <button type="button" class="gc-fmt-chip" data-gc-insert="• ">• Bullet</button>
          <button type="button" class="gc-fmt-chip" data-gc-insert="☐ ">☐ Check</button>
          <button type="button" class="gc-fmt-chip" data-gc-insert="★ Key: ">★ Key</button>
          <button type="button" class="gc-fmt-chip" data-gc-insert="\\n────────────\\n">— Line</button>
        </div>
        <span class="gc-stats-pill" id="ekGcStatsPill">0 words • 0 chars</span>
      </div>
    `;
    document.body.append(canvas);

    // Root-level Undo toast portal
    toastEl = document.createElement("div");
    toastEl.id = "ekNotesToast";
    toastEl.className = "ek-notes-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.innerHTML = `
      <span class="gc-toast-dot" aria-hidden="true"></span>
      <span class="gc-toast-msg" id="ekNotesToastMsg"></span>
      <button type="button" class="gc-btn-undo" id="ekNotesUndoBtn" hidden>Undo</button>
    `;
    document.body.append(toastEl);

    // Wire events
    $("ekNotesBack")?.addEventListener("click", () => {
      const legacyBack = view.querySelector(".sub-back");
      if (legacyBack) legacyBack.click();
      else window.taskoraNotes?.goBack?.();
    });

    fab.addEventListener("click", () => openCanvas(null));
    $("ekGcCloseBtn")?.addEventListener("click", closeCanvas);

    $("ekGcPinBtn")?.addEventListener("click", () => {
      draft.pinned = !draft.pinned;
      syncCanvasMeta();
    });

    canvas.querySelectorAll("[data-gc-cat]").forEach((btn) => {
      btn.addEventListener("click", () => {
        draft.tag = btn.dataset.gcCat;
        syncCanvasMeta();
      });
    });

    $("ekGcBody")?.addEventListener("input", syncLiveStats);

    canvas.querySelectorAll("[data-gc-insert]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const body = $("ekGcBody");
        if (!body) return;
        const raw = btn.dataset.gcInsert.replace(/\\n/g, "\n");
        const start = body.selectionStart ?? body.value.length;
        const end = body.selectionEnd ?? body.value.length;
        const before = body.value.slice(0, start);
        const needsNL = before.length > 0 && !before.endsWith("\n") && !raw.startsWith("\n");
        const snippet = (needsNL ? "\n" : "") + raw;
        body.value = before + snippet + body.value.slice(end);
        const nextPos = start + snippet.length;
        body.focus();
        body.setSelectionRange(nextPos, nextPos);
        syncLiveStats();
      });
    });

    $("ekGcSaveBtn")?.addEventListener("click", () => {
      const title = ($("ekGcTitle")?.value || "").trim();
      const body = ($("ekGcBody")?.value || "").trim();
      if (!title && !body) {
        showToast("Write a title or note first");
        $("ekGcTitle")?.focus();
        return;
      }
      const isEdit = editingId !== null;
      const saved = window.taskoraNotes?.saveNote?.({
        title: title || "Untitled Note",
        body,
        tag: draft.tag,
        pinned: draft.pinned,
        color: draft.color
      }, editingId);
      if (saved) {
        closeCanvas();
        renderList();
        showToast(isEdit ? "Note updated!" : "Note saved!");
      }
    });

    $("ekGcDelBtn")?.addEventListener("click", () => {
      if (editingId === null) return;
      const removed = window.taskoraNotes?.deleteNote?.(editingId);
      closeCanvas();
      if (removed) {
        renderList();
        showToast(`Deleted "${removed.item.title || "Note"}"`, removed);
      }
    });

    $("ekNotesUndoBtn")?.addEventListener("click", () => {
      if (!undoEntry) return;
      const entry = undoEntry;
      hideToast();
      if (window.taskoraNotes?.restoreNote?.(entry)) {
        renderList();
        showToast("Note restored!");
      }
    });

    const searchInp = $("ekNotesSearch");
    const searchClear = $("ekNotesSearchClear");
    searchInp?.addEventListener("input", () => {
      searchTerm = searchInp.value;
      if (searchClear) searchClear.hidden = searchTerm.length === 0;
      renderList();
    });
    searchClear?.addEventListener("click", () => {
      searchTerm = "";
      if (searchInp) {
        searchInp.value = "";
        searchInp.focus();
      }
      searchClear.hidden = true;
      renderList();
    });

    $("ekNotesDensityBtn")?.addEventListener("click", () => {
      compactMode = !compactMode;
      try { localStorage.setItem(DENSITY_KEY, compactMode ? "1" : "0"); } catch {}
      renderList();
      showToast(compactMode ? "Compact view" : "Comfortable view");
    });

    root.querySelectorAll("[data-sn-filter]").forEach((pill) => {
      pill.addEventListener("click", () => {
        activeFilter = pill.dataset.snFilter || "All";
        root.querySelectorAll("[data-sn-filter]").forEach((p) => {
          const on = p === pill;
          p.classList.toggle("active", on);
          p.setAttribute("aria-selected", String(on));
        });
        renderList();
      });
    });

    new MutationObserver(() => {
      syncFabVisibility();
      if (!view.classList.contains("active")) {
        hideToast();
        if (canvas && !canvas.hidden) closeCanvas();
      } else {
        renderList();
      }
    }).observe(view, { attributes: true, attributeFilter: ["class"] });

    window.addEventListener("taskora-notes-changed", renderList);
    window.addEventListener("taskora-cloud-loaded", renderList);
    window.addEventListener("taskora-history-pop", (event) => {
      const overlays = Array.isArray(event.detail?.state?.overlays) ? event.detail.state.overlays : [];
      if (!overlays.includes("ekNotesCanvas") && canvas && !canvas.hidden) {
        closeCanvas();
      }
    });

    renderList();
    syncFabVisibility();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }
})();
