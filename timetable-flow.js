/* ============================================================================
   EKAVRIT — Timetable / Study Planner ("03 Editorial Laser" + "Flow Rail")
   Wires seamlessly to window.taskoraTimetable (redesign.js) so localStorage,
   Firebase sync, repeating sessions, and the Home "NOW" card stay 100% live.
   ============================================================================ */
(() => {
  "use strict";

  const SVG_CHECK = '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';
  const SVG_CLOCK = '<svg class="tt-clock-icon" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';
  const SVG_EDIT = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 3a2.85 2.83 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5Z"/></svg>';
  const SVG_DEL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>';
  const SVG_CAL = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';

  const DOW_SHORT = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"];
  const CATEGORY_META = {
    Study:    { type: "work",  color: "mint",  dot: "var(--tt-tag-study)" },
    Break:    { type: "break", color: "lilac", dot: "var(--tt-tag-break)" },
    Revision: { type: "work",  color: "blue",  dot: "var(--tt-tag-revision)" }
  };

  const $ = (id) => document.getElementById(id);

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function dateKey(d) {
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }

  function parseKey(key) {
    const d = new Date(`${key}T12:00:00`);
    return Number.isNaN(d.getTime()) ? new Date() : d;
  }

  function toMins(hhmm) {
    const [h, m] = String(hhmm || "00:00").split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
    return h * 60 + m;
  }

  // Clean natural 12-hour format without leading zeros on single-digit hours
  function formatNaturalTime(hhmm) {
    let [h, m] = String(hhmm || "00:00").split(":").map(Number);
    if (!Number.isFinite(h) || !Number.isFinite(m)) return { num: String(hhmm || ""), meridiem: "" };
    const meridiem = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    return { num: `${h}:${pad2(m)}`, meridiem };
  }

  function formatDuration(start, end) {
    const diff = Math.max(0, toMins(end) - toMins(start));
    if (!diff) return "0 min";
    const h = Math.floor(diff / 60);
    const m = diff % 60;
    if (h && m) return `${h}h ${m}m`;
    if (h) return h === 1 ? "1 hr" : `${h} hrs`;
    return `${m} min`;
  }

  function formatSummary(list) {
    const count = list.length;
    const mins = list.reduce((sum, s) => sum + Math.max(0, toMins(s.end) - toMins(s.start)), 0);
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    const dur = mins === 0 ? "0m" : h && m ? `${h}h ${m}m` : h ? `${h}h` : `${m}m`;
    return `${count} ${count === 1 ? "session" : "sessions"} • ${dur}`;
  }

  function sessionCategory(s) {
    if (s.type === "break") return "Break";
    if (s.color === "blue") return "Revision";
    return "Study";
  }

  function sessionStatus(s, key) {
    if (s.done) return "done";
    const todayKey = dateKey(new Date());
    if (key < todayKey) return "done";
    if (key > todayKey) return "upcoming";
    const now = new Date();
    const start = new Date(`${key}T${s.start}`);
    const end = new Date(`${key}T${s.end}`);
    if (!Number.isNaN(end.getTime()) && now >= end) return "done";
    if (!Number.isNaN(start.getTime()) && !Number.isNaN(end.getTime()) && now >= start && now < end) return "live";
    return "upcoming";
  }

  function esc(str) {
    return String(str ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  function notify(msg) {
    if (window.taskoraTimetable?.notify) {
      window.taskoraTimetable.notify(msg);
      return;
    }
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(notify._t);
    notify._t = setTimeout(() => el.classList.remove("show"), 2000);
  }

  function weekDaysFor(key) {
    const sel = parseKey(key);
    const monday = new Date(sel);
    monday.setDate(sel.getDate() - ((sel.getDay() + 6) % 7));
    const days = [];
    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      days.push({
        key: dateKey(d),
        dow: DOW_SHORT[i],
        num: d.getDate(),
        full: d.toLocaleDateString("en-IN", { weekday: "long" }),
        date: d
      });
    }
    return days;
  }

  function getSelectedKey() {
    if (window.taskoraTimetable?.getSelected) return window.taskoraTimetable.getSelected();
    return dateKey(new Date());
  }

  function setSelectedKey(key) {
    if (window.taskoraTimetable?.setSelected) {
      window.taskoraTimetable.setSelected(key);
    }
    render();
  }

  function getDaySessions(key) {
    if (window.taskoraTimetable?.getDaySessions) return window.taskoraTimetable.getDaySessions(key);
    return [];
  }

  function hasSessionsOn(key) {
    if (window.taskoraTimetable?.hasSessionsOn) return window.taskoraTimetable.hasSessionsOn(key);
    return false;
  }

  let editingId = null;
  let editingOriginalColor = null;
  let selectedCategory = "Study";
  let repeatDaily = false;
  let view = null;
  let root = null;
  let fab = null;
  let backdrop = null;

  function syncFabVisibility() {
    if (!fab || !view) return;
    const locked = document.body.classList.contains("auth-locked");
    const active = view.classList.contains("active");
    fab.hidden = !(active && !locked);
    if (!active && backdrop?.classList.contains("open")) closeSheet();
  }

  function setCategory(cat) {
    selectedCategory = CATEGORY_META[cat] ? cat : "Study";
    backdrop?.querySelectorAll(".tt-tag-btn").forEach((b) => {
      const on = b.dataset.ttCat === selectedCategory;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function setRepeat(daily) {
    repeatDaily = !!daily;
    backdrop?.querySelectorAll(".tt-repeat-opt").forEach((btn) => {
      const active = (btn.dataset.ttRepeat === "daily") === repeatDaily;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-pressed", String(active));
    });
  }

  let ttStart24 = "14:00";
  let ttEnd24 = "15:30";
  let ttActiveSlot = "start";
  let ttRoller = null;

  function fmtTtPill(time24) {
    if (window.EkavritRoller?.fmt12Natural) return window.EkavritRoller.fmt12Natural(time24);
    const [rawH, rawM] = String(time24 || "00:00").split(":").map(Number);
    const h = Number.isFinite(rawH) ? rawH : 0;
    const m = Number.isFinite(rawM) ? rawM : 0;
    const ap = h >= 12 ? "PM" : "AM";
    return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`;
  }

  function syncTtPills() {
    const startValEl = $("ekTtStartVal");
    const endValEl = $("ekTtEndVal");
    const startBtn = $("ekTtStartPill");
    const endBtn = $("ekTtEndPill");
    if (startValEl) startValEl.textContent = fmtTtPill(ttStart24);
    if (endValEl) endValEl.textContent = fmtTtPill(ttEnd24);
    if (startBtn) {
      startBtn.classList.toggle("active", ttActiveSlot === "start");
      startBtn.setAttribute("aria-pressed", String(ttActiveSlot === "start"));
    }
    if (endBtn) {
      endBtn.classList.toggle("active", ttActiveSlot === "end");
      endBtn.setAttribute("aria-pressed", String(ttActiveSlot === "end"));
    }
  }

  function switchTtSlot(slot, smooth = true) {
    ttActiveSlot = slot === "end" ? "end" : "start";
    syncTtPills();
    ttRoller?.setTime24(ttActiveSlot === "end" ? ttEnd24 : ttStart24, smooth, false);
  }

  function openSheet(session = null) {
    if (!backdrop) return;
    const titleEl = $("ekTtSheetTitle");
    const inpTitle = $("ekTtTitle");
    const saveBtn = $("ekTtSaveBtn");

    if (session) {
      editingId = session.id;
      editingOriginalColor = session.color || null;
      if (titleEl) titleEl.textContent = "Edit Schedule";
      if (saveBtn) saveBtn.textContent = "Save Changes";
      if (inpTitle) inpTitle.value = session.title || "";
      ttStart24 = session.start || "09:00";
      ttEnd24 = session.end || "10:00";
      setCategory(sessionCategory(session));
      setRepeat(session.repeat === "daily");
    } else {
      editingId = null;
      editingOriginalColor = null;
      if (titleEl) titleEl.textContent = "New Schedule";
      if (saveBtn) saveBtn.textContent = "Save Schedule";
      if (inpTitle) inpTitle.value = "";
      ttStart24 = "14:00";
      ttEnd24 = "15:30";
      setCategory("Study");
      setRepeat(false);
    }

    ttActiveSlot = "start";
    syncTtPills();
    ttRoller?.setTime24(ttStart24, false, false);

    backdrop.classList.add("open");
    backdrop.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      ttRoller?.resync();
      setTimeout(() => ttRoller?.resync(), 60);
    });
    setTimeout(() => inpTitle?.focus(), 180);
  }

  function closeSheet() {
    if (!backdrop) return;
    backdrop.classList.remove("open");
    backdrop.setAttribute("aria-hidden", "true");
    editingId = null;
    editingOriginalColor = null;
  }

  function shiftMonth(delta) {
    const sel = parseKey(getSelectedKey());
    const targetDay = sel.getDate();
    sel.setDate(1);
    sel.setMonth(sel.getMonth() + delta);
    const maxDay = new Date(sel.getFullYear(), sel.getMonth() + 1, 0).getDate();
    sel.setDate(Math.min(targetDay, maxDay));
    setSelectedKey(dateKey(sel));
  }

  function render() {
    if (!root) return;
    const key = getSelectedKey();
    const sel = parseKey(key);
    const days = weekDaysFor(key);
    const activeIdx = Math.max(0, days.findIndex((d) => d.key === key));
    const list = getDaySessions(key);

    const monthLabel = $("ekTtMonthLabel");
    if (monthLabel) {
      monthLabel.textContent = new Intl.DateTimeFormat("en-IN", { month: "long", year: "numeric" }).format(sel);
    }

    const strip = $("ekTtStrip");
    if (strip) {
      strip.innerHTML =
        days.map((d) => {
          const active = d.key === key;
          const has = hasSessionsOn(d.key);
          return `<button type="button" class="tt-laser-day${active ? " active" : ""}" data-tt-key="${d.key}" aria-pressed="${active}">
            <span class="tt-laser-dow">${d.dow}</span>
            <span class="tt-laser-num">${d.num}</span>
            <span class="tt-laser-dot${has ? " has" : ""}" aria-hidden="true"></span>
          </button>`;
        }).join("") +
        `<div class="tt-laser-beam" style="transform: translateX(${activeIdx * 100}%);" aria-hidden="true"></div>`;

      strip.querySelectorAll("[data-tt-key]").forEach((btn) => {
        btn.addEventListener("click", () => setSelectedKey(btn.dataset.ttKey));
      });
    }

    const dateTitle = $("ekTtSelectedDate");
    if (dateTitle) {
      dateTitle.textContent = new Intl.DateTimeFormat("en-IN", {
        weekday: "long",
        day: "numeric",
        month: "long"
      }).format(sel);
    }

    const summaryPill = $("ekTtSummaryPill");
    if (summaryPill) summaryPill.textContent = formatSummary(list);

    const railHost = $("ekTtRailHost");
    if (!railHost) return;

    if (!list.length) {
      const dayName = sel.toLocaleDateString("en-IN", { weekday: "long" });
      railHost.innerHTML = `<div class="tt-empty-card">
        <div class="tt-empty-icon" aria-hidden="true">${SVG_CAL}</div>
        <p class="tt-empty-title">No sessions for ${esc(dayName)}</p>
        <p class="tt-empty-sub">Tap the <strong>+</strong> button on the right to add a new schedule.</p>
      </div>`;
      return;
    }

    railHost.innerHTML = `<div class="tt-flow-rail">${list.map((s) => {
      const status = sessionStatus(s, key);
      const nodeCls = status === "done" ? "is-done" : status === "live" ? "is-live" : "is-upcoming";
      const st = formatNaturalTime(s.start);
      const en = formatNaturalTime(s.end);
      const cat = sessionCategory(s);
      const catDot = (CATEGORY_META[cat] || CATEGORY_META.Study).dot;
      const note = String(s.note || "").trim();

      return `<div class="tt-flow-row">
        <div class="tt-flow-node ${nodeCls}" aria-hidden="true">${status === "done" ? SVG_CHECK : ""}</div>
        <article class="tt-flow-card${status === "live" ? " is-live" : ""}">
          <div class="tt-card-top">
            <div class="tt-card-title-group">
              <h3 class="tt-card-title">${esc(s.title)}</h3>
              ${status === "live" ? '<span class="tt-live-badge"><span class="tt-live-dot" aria-hidden="true"></span>LIVE</span>' : ""}
            </div>
            <div class="tt-card-actions">
              <button type="button" class="tt-act-btn" data-tt-edit="${esc(s.id)}" title="Edit session" aria-label="Edit ${esc(s.title)}">${SVG_EDIT}</button>
              <button type="button" class="tt-act-btn del" data-tt-del="${esc(s.id)}" title="Delete session" aria-label="Delete ${esc(s.title)}">${SVG_DEL}</button>
            </div>
          </div>

          <div class="tt-time-pill">
            ${SVG_CLOCK}
            <span class="tt-time-range">
              <span><span class="tt-t-num">${esc(st.num)}</span><span class="tt-t-meridiem">${esc(st.meridiem)}</span></span>
              <span class="tt-t-sep">–</span>
              <span><span class="tt-t-num">${esc(en.num)}</span><span class="tt-t-meridiem">${esc(en.meridiem)}</span></span>
            </span>
          </div>

          <div class="tt-meta-row">
            <span class="tt-meta-pill">
              <span>${esc(formatDuration(s.start, s.end))}</span>
              <span aria-hidden="true" style="opacity:0.4;">•</span>
              <span class="tt-cat-dot" style="background:${catDot};" aria-hidden="true"></span>
              <span>${esc(cat)}</span>
            </span>
            ${s.repeat === "daily" ? '<span class="tt-repeat-tag">Daily</span>' : ""}
          </div>
          ${note ? `<p class="tt-card-note">${esc(note)}</p>` : ""}
        </article>
      </div>`;
    }).join("")}</div>`;

    railHost.querySelectorAll("[data-tt-edit]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const target = list.find((s) => String(s.id) === String(btn.dataset.ttEdit));
        if (target) openSheet(target);
      });
    });

    railHost.querySelectorAll("[data-tt-del]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const id = btn.dataset.ttDel;
        const target = list.find((s) => String(s.id) === String(id));
        if (window.taskoraTimetable?.deleteSession?.(id)) {
          notify(target ? `Deleted "${target.title}"` : "Session deleted");
          render();
        }
      });
    });
  }

  function buildUI() {
    view = $("timetableView");
    if (!view || view.dataset.ekTtReady === "1") return;
    view.dataset.ekTtReady = "1";
    view.classList.add("ek-timetable-view");

    root = document.createElement("div");
    root.id = "ekTtRoot";
    root.className = "ek-tt-root";
    root.innerHTML = `
      <header class="tt-header">
        <div class="tt-header-copy">
          <p class="tt-eyebrow">MAKE ROOM FOR WHAT MATTERS</p>
          <h1 class="tt-title">Timetable</h1>
        </div>
        <div class="tt-month-bar" role="group" aria-label="Month navigation">
          <button type="button" class="tt-month-btn" id="ekTtPrevMonth" aria-label="Previous month">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="15 18 9 12 15 6"/></svg>
          </button>
          <span class="tt-month-txt" id="ekTtMonthLabel"></span>
          <button type="button" class="tt-month-btn" id="ekTtNextMonth" aria-label="Next month">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6"/></svg>
          </button>
        </div>
      </header>

      <div class="tt-strip-laser" id="ekTtStrip" role="group" aria-label="Week date selector"></div>

      <div class="tt-summary-row">
        <h2 class="tt-selected-date" id="ekTtSelectedDate"></h2>
        <span class="tt-summary-pill" id="ekTtSummaryPill">0 sessions • 0m</span>
      </div>

      <div id="ekTtRailHost" aria-live="polite"></div>
    `;
    view.prepend(root);

    // Portal FAB on body so position: fixed stays anchored during screen glide animations
    fab = document.createElement("button");
    fab.type = "button";
    fab.id = "ekTtFab";
    fab.className = "ek-tt-portal";
    fab.setAttribute("aria-label", "Add new schedule");
    fab.title = "New Schedule";
    fab.hidden = true;
    fab.innerHTML = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
    document.body.append(fab);

    // Compact half-screen New / Edit Schedule bottom sheet portal
    backdrop = document.createElement("div");
    backdrop.id = "ekTtSheetBackdrop";
    backdrop.className = "ek-tt-portal";
    backdrop.setAttribute("aria-hidden", "true");
    backdrop.innerHTML = `
      <div class="tt-half-sheet" role="dialog" aria-modal="true" aria-labelledby="ekTtSheetTitle">
        <div>
          <div class="tt-sheet-handle" aria-hidden="true"></div>
          <div class="tt-sheet-head">
            <h3 class="tt-sheet-title" id="ekTtSheetTitle">New Schedule</h3>
            <button type="button" class="tt-sheet-close" id="ekTtCloseSheet" aria-label="Close">×</button>
          </div>
        </div>

        <form class="tt-sheet-form" id="ekTtForm" novalidate>
          <div>
            <label class="tt-field-label" for="ekTtTitle">Subject / Title</label>
            <input id="ekTtTitle" type="text" maxlength="120" class="tt-field-input" placeholder="e.g., Physics, Breakfast, Math" required />
          </div>

          <div class="ek-roller-dual-pills" role="group" aria-label="Select start or end time">
            <button type="button" class="ek-roller-dual-btn active" id="ekTtStartPill" aria-pressed="true">
              <span class="ek-roller-dual-lbl">Start Time</span>
              <span class="ek-roller-dual-val" id="ekTtStartVal">2:00 PM</span>
            </button>
            <button type="button" class="ek-roller-dual-btn" id="ekTtEndPill" aria-pressed="false">
              <span class="ek-roller-dual-lbl">End Time</span>
              <span class="ek-roller-dual-val" id="ekTtEndVal">3:30 PM</span>
            </button>
          </div>

          <div id="ekTtRollerHost"></div>

          <div>
            <label class="tt-field-label">Category</label>
            <div class="tt-cat-row">
              <div class="tt-tag-chips">
                <button type="button" class="tt-tag-btn active" data-tt-cat="Study" aria-pressed="true">Study</button>
                <button type="button" class="tt-tag-btn" data-tt-cat="Break" aria-pressed="false">Break</button>
                <button type="button" class="tt-tag-btn" data-tt-cat="Revision" aria-pressed="false">Revision</button>
              </div>
            </div>
          </div>

          <div>
            <label class="tt-field-label">Repeat</label>
            <div class="tt-repeat-chips" role="group" aria-label="Schedule repeat">
              <button type="button" class="tt-repeat-opt active" data-tt-repeat="none" aria-pressed="true">Today</button>
              <button type="button" class="tt-repeat-opt" data-tt-repeat="daily" aria-pressed="false">Every Day</button>
            </div>
          </div>

          <button type="submit" class="tt-btn-save" id="ekTtSaveBtn">Save Schedule</button>
        </form>
      </div>
    `;
    document.body.append(backdrop);

    if (window.EkavritRoller?.createClockRoller) {
      ttRoller = window.EkavritRoller.createClockRoller($("ekTtRollerHost"), {
        showHeader: false,
        hour12: 2,
        min: 0,
        period: "PM",
        onChange: (val) => {
          if (ttActiveSlot === "end") ttEnd24 = val.time24;
          else ttStart24 = val.time24;
          syncTtPills();
        }
      });
    }

    $("ekTtStartPill")?.addEventListener("click", () => switchTtSlot("start", true));
    $("ekTtEndPill")?.addEventListener("click", () => switchTtSlot("end", true));

    $("ekTtPrevMonth")?.addEventListener("click", () => shiftMonth(-1));
    $("ekTtNextMonth")?.addEventListener("click", () => shiftMonth(1));
    fab.addEventListener("click", () => openSheet(null));
    $("ekTtCloseSheet")?.addEventListener("click", closeSheet);
    backdrop.addEventListener("click", (e) => {
      if (e.target === backdrop) closeSheet();
    });
    backdrop.querySelectorAll(".tt-tag-btn").forEach((btn) => {
      btn.addEventListener("click", () => setCategory(btn.dataset.ttCat));
    });
    backdrop.querySelectorAll(".tt-repeat-opt").forEach((btn) => {
      btn.addEventListener("click", () => setRepeat(btn.dataset.ttRepeat === "daily"));
    });

    $("ekTtForm")?.addEventListener("submit", (e) => {
      e.preventDefault();
      const title = ($("ekTtTitle")?.value || "").trim();
      const start = ttStart24;
      const end = ttEnd24;

      if (!title) {
        notify("Please enter a subject/title");
        $("ekTtTitle")?.focus();
        return;
      }
      if (!start || !end || end <= start) {
        notify("End time must be later than start");
        return;
      }

      const meta = CATEGORY_META[selectedCategory] || CATEGORY_META.Study;
      const existing = editingId ? getDaySessions(getSelectedKey()).find((s) => String(s.id) === String(editingId)) : null;
      const targetDate = existing && existing.repeat === "daily" ? existing.date : (existing?.date || getSelectedKey());

      const payload = {
        title,
        start,
        end,
        date: targetDate,
        repeat: repeatDaily ? "daily" : "none",
        type: meta.type,
        note: existing?.note || "",
        color: selectedCategory === "Study" && editingOriginalColor === "lilac" ? "lilac" : meta.color
      };

      const isEdit = editingId !== null;
      if (window.taskoraTimetable?.saveSession?.(payload, editingId)) {
        closeSheet();
        render();
        notify(isEdit ? "Session updated" : "Session saved");
      }
    });

    // Keep FAB visibility synced with active screen & auth lock
    new MutationObserver(syncFabVisibility).observe(view, { attributes: true, attributeFilter: ["class"] });
    new MutationObserver(syncFabVisibility).observe(document.body, { attributes: true, attributeFilter: ["class"] });

    // Live updates on state/cloud/theme changes & every 15s for LIVE badge transitions
    window.addEventListener("taskora-state-changed", render);
    window.addEventListener("taskora-cloud-loaded", render);
    window.addEventListener("taskora-history-pop", () => {
      if (backdrop?.classList.contains("open")) closeSheet();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && backdrop?.classList.contains("open")) closeSheet();
    });
    setInterval(() => {
      if (view?.classList.contains("active")) render();
    }, 15000);

    syncFabVisibility();
    render();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }
})();
