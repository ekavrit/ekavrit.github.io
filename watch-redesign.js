/* ============================================================================
   EKAVRIT — Watch ("Bento Pulse" Glass SaaS: Stopwatch, Timer, Alarm)
   Preserves 100% of existing timing, persistence (localStorage + cloud sync),
   native Android TaskoraAlarm scheduling, repeat days, and Web Audio tunes.
   Fixes concentric SVG Stopwatch ticks, proportional 360° clockwise Timer
   orbit, 4-preset custom slot popup, and unclipped root-portal Alarm sheet.
   ============================================================================ */
(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const main = document.querySelector("main");
  if (!main) return;

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, "0");
  const clamp = (val, min, max) => Math.max(min, Math.min(max, Number.isNaN(val) ? min : val));

  const SVG_RESET = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/></svg>';
  const SVG_LAP = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 15s1-1 4-1 5 2 8 2 4-1 4-1V3s-1 1-4 1-5-2-8-2-4 1-4 1z"/><line x1="4" y1="22" x2="4" y2="15"/></svg>';
  const SVG_SLIDERS = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>';
  const SVG_PLUS = '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>';
  const SVG_PLAY = '<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 3 20 12 6 21 6 3"/></svg>';
  const SVG_STOP = '<svg width="11" height="11" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="5" y="5" width="14" height="14" rx="2"/></svg>';
  const SVG_CHK = '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  const tuneNames = ["Sunrise Glow", "Soft Chimes", "Morning Birds", "Gentle Piano"];
  const tuneMelodies = [
    [523, 659, 784, 1047, 784, 659],
    [784, 988, 1175, 988, 784, 659],
    [659, 784, 880, 784, 659, 587],
    [392, 523, 659, 784, 659, 523]
  ];
  const DAY_NAMES = ["M", "T", "W", "T", "F", "S", "S"];
  const TAB_ORDER = ["stopwatch", "timer", "alarm"];
  const CUSTOM_TIMER_KEY = "ek_watch_custom_timer_sec";
  const TIMER_RADIUS = 112;
  const TIMER_CIRC = 2 * Math.PI * TIMER_RADIUS;

  function toastMsg(text) {
    const t = $("toast");
    if (!t) return;
    t.textContent = text;
    t.classList.add("show");
    clearTimeout(toastMsg._timer);
    toastMsg._timer = setTimeout(() => t.classList.remove("show"), 2000);
  }

  let panel = $("watchPanel");
  if (!panel) {
    panel = document.createElement("section");
    panel.id = "watchPanel";
    panel.className = "view extra-screen";
    main.append(panel);
  }
  panel.classList.add("ek-watch-view");

  // Clean up any stale portals if script is somehow re-evaluated
  ["alarmAdd", "timerModal", "alarmModal", "timerComplete", "alarmRinging"].forEach((id) => {
    const existing = $(id);
    if (existing) existing.remove();
  });

  panel.innerHTML = `
    <div class="bp-root">
      <header class="bp-header">
        <div>
          <p class="bp-eyebrow">TIME TOOLS</p>
          <h1 class="bp-title">Watch</h1>
        </div>
        <div class="bp-status-pill" aria-live="polite">
          <span class="bp-pulse-dot" aria-hidden="true"></span>
          <span id="bpHeaderStatus">Ready</span>
        </div>
      </header>

      <div class="bp-tab-bar" role="tablist" aria-label="Time tools">
        <div class="bp-tab-slider" id="bpTabSlider" aria-hidden="true"></div>
        <button type="button" class="bp-tab-btn active" data-watch-tab="stopwatch" role="tab" aria-selected="true">Stopwatch</button>
        <button type="button" class="bp-tab-btn" data-watch-tab="timer" role="tab" aria-selected="false">Timer</button>
        <button type="button" class="bp-tab-btn" data-watch-tab="alarm" role="tab" aria-selected="false">Alarm</button>
      </div>

      <section class="bp-pane active" data-watch-pane="stopwatch">
        <div class="bp-card bp-dial-card">
          <div class="bp-dial-recess" id="stopwatchDial">
            <svg class="bp-dial-svg" viewBox="0 0 280 280" aria-hidden="true">
              <circle cx="140" cy="140" r="116" fill="none" stroke="var(--wp-soft)" stroke-width="1.4" />
              <g id="bpSwTicks"></g>
              <g id="bpSwOrbit" transform="rotate(0 140 140)">
                <circle class="bp-sw-orbit-dot" cx="140" cy="24" r="5.5" />
              </g>
            </svg>
            <div class="bp-dial-center">
              <strong class="bp-dial-digits" id="stopwatchReadout">00:00.00</strong>
              <span class="bp-dial-sub">ELAPSED TIME</span>
            </div>
          </div>
          <div class="bp-telemetry">
            <span>Laps: <strong id="bpSwTeleLaps">0</strong></span>
            <span>Last Split: <strong id="bpSwTeleLast">--:--.--</strong></span>
          </div>
        </div>

        <div class="bp-action-strip">
          <button type="button" class="bp-btn-sec" id="swReset" aria-label="Reset stopwatch" title="Reset">${SVG_RESET}</button>
          <button type="button" class="bp-btn-cta" id="swToggle">Start</button>
          <button type="button" class="bp-btn-sec" id="swLap" aria-label="Record lap" title="Lap" disabled>${SVG_LAP}</button>
        </div>

        <div class="bp-card bp-laps-card" id="lapCard" hidden>
          <div class="bp-laps-head">
            <span>Laps</span>
            <span id="lapCount">0</span>
          </div>
          <div class="bp-laps-scroll" id="lapList"></div>
        </div>
      </section>

      <section class="bp-pane" data-watch-pane="timer">
        <div class="bp-card bp-dial-card">
          <div class="bp-dial-recess">
            <svg class="bp-dial-svg" viewBox="0 0 280 280" aria-hidden="true">
              <defs>
                <linearGradient id="ekWatchTimerGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" style="stop-color:var(--wp-accent-2)" />
                  <stop offset="55%" style="stop-color:var(--wp-accent)" />
                  <stop offset="100%" style="stop-color:var(--wp-accent-strong)" />
                </linearGradient>
              </defs>
              <circle class="bp-timer-track" cx="140" cy="140" r="${TIMER_RADIUS}" />
              <circle class="bp-timer-arc" id="timerProgress" cx="140" cy="140" r="${TIMER_RADIUS}" stroke="url(#ekWatchTimerGrad)" transform="rotate(-90 140 140)" />
              <g id="timerKnobGroup" transform="rotate(0 140 140)">
                <circle class="bp-timer-dot" cx="140" cy="28" r="7.5" />
              </g>
            </svg>
            <button type="button" class="bp-dial-center is-btn" id="timerEdit" aria-label="Edit timer duration">
              <strong class="bp-dial-digits" id="timerReadout">01:00:00</strong>
              <span class="bp-dial-sub">FOCUS TIMER</span>
            </button>
          </div>
          <div class="bp-telemetry">
            <span>Preset: <strong id="bpTimerTelePreset">60 min</strong></span>
            <span>Ends at: <strong id="bpTimerTeleEnds">--:--</strong></span>
          </div>
        </div>

        <div class="bp-preset-grid" id="timerPresets">
          <button type="button" class="bp-preset-btn" data-preset="15">15 min</button>
          <button type="button" class="bp-preset-btn active" data-preset="60">60 min</button>
          <button type="button" class="bp-preset-btn is-empty-slot" id="bpPresetCustomSlot" data-preset="custom" aria-label="Custom timer slot">—</button>
          <button type="button" class="bp-preset-btn" id="bpBtnCustomize" aria-label="Customize timer duration">${SVG_SLIDERS}<span>Customize</span></button>
        </div>

        <div class="bp-action-strip">
          <button type="button" class="bp-btn-sec" id="timerReset" aria-label="Reset timer" title="Reset">${SVG_RESET}</button>
          <button type="button" class="bp-btn-cta" id="timerToggle">Start</button>
          <button type="button" class="bp-btn-sec" id="timerAdd" aria-label="Add one minute" title="Add 1 minute">+1m</button>
        </div>
      </section>

      <section class="bp-pane" data-watch-pane="alarm">
        <div class="bp-card bp-alarm-status">
          <span class="bp-pulse-dot" aria-hidden="true"></span>
          <span id="nextAlarm">No active alarms</span>
        </div>
        <div class="bp-alarm-list" id="watchAlarmCards"></div>
        <p class="bp-empty-alarms" id="alarmEmpty">No alarms yet. Tap + to add your first alarm.</p>
      </section>
    </div>
  `;

  // Root-level floating Alarm "+" FAB (never clipped by ancestor transforms)
  const alarmFab = document.createElement("button");
  alarmFab.type = "button";
  alarmFab.id = "alarmAdd";
  alarmFab.className = "ek-watch-fab";
  alarmFab.setAttribute("aria-label", "Add alarm");
  alarmFab.title = "New Alarm";
  alarmFab.hidden = true;
  alarmFab.innerHTML = SVG_PLUS;
  document.body.append(alarmFab);

  // Root-level Modal 1: Custom Timer Bottom Sheet (z-index: 9999)
  const timerModal = document.createElement("div");
  timerModal.id = "timerModal";
  timerModal.className = "watch-modal-backdrop ek-watch-portal";
  timerModal.hidden = true;
  timerModal.setAttribute("aria-hidden", "true");
  timerModal.innerHTML = `
    <div class="bp-sheet" role="dialog" aria-modal="true" aria-labelledby="timerModalTitle">
      <div class="bp-sheet-head">
        <div class="bp-sheet-handle" aria-hidden="true"></div>
        <div class="bp-sheet-title-row">
          <h2 class="bp-sheet-title" id="timerModalTitle">Custom Timer</h2>
          <button type="button" class="bp-sheet-close" data-close-modal="timerModal" aria-label="Close">×</button>
        </div>
      </div>
      <div class="bp-sheet-body">
        <div class="bp-picker-card">
          <div class="bp-step-col">
            <button type="button" class="bp-step-btn" data-tstep="h" data-dir="1" aria-label="Increase hours">+</button>
            <input type="number" class="bp-step-input" id="durationHours" value="00" min="0" max="23" aria-label="Hours" />
            <button type="button" class="bp-step-btn" data-tstep="h" data-dir="-1" aria-label="Decrease hours">−</button>
            <span class="bp-step-lbl">Hrs</span>
          </div>
          <span class="bp-picker-colon" aria-hidden="true">:</span>
          <div class="bp-step-col">
            <button type="button" class="bp-step-btn" data-tstep="m" data-dir="1" aria-label="Increase minutes">+</button>
            <input type="number" class="bp-step-input" id="durationMinutes" value="25" min="0" max="59" aria-label="Minutes" />
            <button type="button" class="bp-step-btn" data-tstep="m" data-dir="-1" aria-label="Decrease minutes">−</button>
            <span class="bp-step-lbl">Min</span>
          </div>
          <span class="bp-picker-colon" aria-hidden="true">:</span>
          <div class="bp-step-col">
            <button type="button" class="bp-step-btn" data-tstep="s" data-dir="1" aria-label="Increase seconds">+</button>
            <input type="number" class="bp-step-input" id="durationSeconds" value="00" min="0" max="59" aria-label="Seconds" />
            <button type="button" class="bp-step-btn" data-tstep="s" data-dir="-1" aria-label="Decrease seconds">−</button>
            <span class="bp-step-lbl">Sec</span>
          </div>
        </div>
        <div>
          <span class="bp-field-lbl">Quick Presets</span>
          <div class="bp-quick-chips">
            <button type="button" class="bp-quick-chip" data-qsec="10">10 sec</button>
            <button type="button" class="bp-quick-chip" data-qsec="300">5 min</button>
            <button type="button" class="bp-quick-chip" data-qsec="1500">25 min</button>
            <button type="button" class="bp-quick-chip" data-qsec="2700">45 min</button>
          </div>
        </div>
      </div>
      <div class="bp-sheet-footer">
        <button type="button" class="bp-btn-ghost" data-close-modal="timerModal">Cancel</button>
        <button type="button" class="bp-btn-accent" id="durationSave">Set</button>
      </div>
    </div>
  `;
  document.body.append(timerModal);

  // Root-level Modal 2: Redesigned New / Edit Alarm Bottom Sheet (z-index: 9999)
  const alarmModal = document.createElement("div");
  alarmModal.id = "alarmModal";
  alarmModal.className = "watch-modal-backdrop ek-watch-portal";
  alarmModal.hidden = true;
  alarmModal.setAttribute("aria-hidden", "true");
  alarmModal.innerHTML = `
    <form class="bp-sheet" id="alarmForm" role="dialog" aria-modal="true" aria-labelledby="alarmModalTitle" novalidate>
      <div class="bp-sheet-head">
        <div class="bp-sheet-handle" aria-hidden="true"></div>
        <div class="bp-sheet-title-row">
          <h2 class="bp-sheet-title" id="alarmModalTitle">New Alarm</h2>
          <button type="button" class="bp-sheet-close" data-close-modal="alarmModal" aria-label="Close">×</button>
        </div>
      </div>
      <div class="bp-sheet-body">
        <div class="bp-picker-card">
          <div class="bp-step-col">
            <button type="button" class="bp-step-btn" data-astep="h" data-dir="1" aria-label="Increase hour">+</button>
            <input type="number" class="bp-step-input" id="bpAlHour" value="07" min="1" max="12" aria-label="Alarm hour" />
            <button type="button" class="bp-step-btn" data-astep="h" data-dir="-1" aria-label="Decrease hour">−</button>
            <span class="bp-step-lbl">Hour</span>
          </div>
          <span class="bp-picker-colon" aria-hidden="true">:</span>
          <div class="bp-step-col">
            <button type="button" class="bp-step-btn" data-astep="m" data-dir="1" aria-label="Increase minute">+</button>
            <input type="number" class="bp-step-input" id="bpAlMin" value="00" min="0" max="59" aria-label="Alarm minute" />
            <button type="button" class="bp-step-btn" data-astep="m" data-dir="-1" aria-label="Decrease minute">−</button>
            <span class="bp-step-lbl">Min</span>
          </div>
          <div class="bp-ampm-col" role="group" aria-label="AM or PM">
            <button type="button" class="bp-ampm-btn active" data-bp-ampm="AM" aria-pressed="true">AM</button>
            <button type="button" class="bp-ampm-btn" data-bp-ampm="PM" aria-pressed="false">PM</button>
          </div>
        </div>

        <div>
          <label class="bp-field-lbl" for="watchAlarmLabel">Label</label>
          <input id="watchAlarmLabel" type="text" maxlength="60" class="bp-field-input" placeholder="Morning Revision" />
        </div>

        <div>
          <span class="bp-field-lbl">Repeat</span>
          <div class="bp-repeat-pills">
            <button type="button" class="bp-rep-pill" data-repeat-mode="once" aria-pressed="false">Once</button>
            <button type="button" class="bp-rep-pill" data-repeat-mode="everyday" aria-pressed="false">Everyday</button>
          </div>
          <div class="bp-days-row" id="watchRepeatDays">
            ${DAY_NAMES.map((d, i) => `<button type="button" class="bp-day-circ" data-repeat-day="${i}" aria-label="${["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"][i]}" aria-pressed="false">${d}</button>`).join("")}
          </div>
        </div>

        <div>
          <span class="bp-field-lbl">Alarm Tune</span>
          <div class="bp-tunes-list" id="alarmTuneList"></div>
        </div>
      </div>
      <div class="bp-sheet-footer">
        <button type="button" class="bp-btn-danger" id="alarmDeleteCurrent" hidden>Delete</button>
        <button type="submit" class="bp-btn-accent">Save Alarm</button>
      </div>
    </form>
  `;
  document.body.append(alarmModal);

  // Root-level Modal 3: Timer Complete
  const timerComplete = document.createElement("div");
  timerComplete.id = "timerComplete";
  timerComplete.className = "watch-modal-backdrop ek-watch-portal";
  timerComplete.hidden = true;
  timerComplete.setAttribute("aria-hidden", "true");
  timerComplete.innerHTML = `
    <section class="bp-sheet" role="dialog" aria-modal="true" aria-labelledby="bpTimerDoneTitle">
      <div class="bp-alert-mark" aria-hidden="true">✓</div>
      <h2 id="bpTimerDoneTitle">Focus session complete</h2>
      <p>Your timer has reached 00:00:00.</p>
      <div class="bp-alert-actions">
        <button type="button" class="bp-btn-ghost" id="timerDone">Done</button>
        <button type="button" class="bp-btn-accent" id="timerRestart">Restart</button>
      </div>
    </section>
  `;
  document.body.append(timerComplete);

  // Root-level Modal 4: Alarm Ringing
  const alarmRinging = document.createElement("div");
  alarmRinging.id = "alarmRinging";
  alarmRinging.className = "watch-modal-backdrop ek-watch-portal";
  alarmRinging.hidden = true;
  alarmRinging.setAttribute("aria-hidden", "true");
  alarmRinging.innerHTML = `
    <section class="bp-sheet" role="alertdialog" aria-modal="true" aria-labelledby="ringingAlarmTitle">
      <div class="bp-alert-mark" aria-hidden="true">◷</div>
      <h2 id="ringingAlarmTitle">It’s time</h2>
      <p id="ringingAlarmTime"></p>
      <div class="bp-alert-actions">
        <button type="button" class="bp-btn-ghost" id="alarmSnooze">Snooze 5m</button>
        <button type="button" class="bp-btn-accent" id="alarmDismiss">Dismiss</button>
      </div>
    </section>
  `;
  document.body.append(alarmRinging);

  // Modal helpers (sync hidden + aria-hidden + slide-up .open class)
  const closeTimers = {};
  function showModal(id) {
    const el = $(id);
    if (!el) return;
    clearTimeout(closeTimers[id]);
    el.hidden = false;
    el.setAttribute("aria-hidden", "false");
    requestAnimationFrame(() => {
      requestAnimationFrame(() => el.classList.add("open"));
    });
  }
  function hideModal(id) {
    const el = $(id);
    if (!el) return;
    el.classList.remove("open");
    el.setAttribute("aria-hidden", "true");
    clearTimeout(closeTimers[id]);
    closeTimers[id] = setTimeout(() => {
      if (!el.classList.contains("open")) el.hidden = true;
    }, 260);
  }

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.closeModal === "alarmModal") stopTunePreview();
      hideModal(btn.dataset.closeModal);
    });
  });
  timerModal.addEventListener("click", (e) => { if (e.target === timerModal) hideModal("timerModal"); });
  alarmModal.addEventListener("click", (e) => {
    if (e.target === alarmModal) {
      stopTunePreview();
      hideModal("alarmModal");
    }
  });

  // =========================================================================
  // 1. PRECISION-CENTERED 60 RADIAL STOPWATCH TICKS (trigonometric around 140,140)
  // =========================================================================
  const swTicksGroup = $("bpSwTicks");
  if (swTicksGroup) {
    const cx = 140;
    const cy = 140;
    const lines = [];
    for (let i = 0; i < 60; i++) {
      const isMajor = i % 5 === 0;
      const rad = (i * 6 - 90) * (Math.PI / 180);
      const rOuter = isMajor ? 126 : 122;
      const rInner = 113;
      const x1 = (cx + rInner * Math.cos(rad)).toFixed(2);
      const y1 = (cy + rInner * Math.sin(rad)).toFixed(2);
      const x2 = (cx + rOuter * Math.cos(rad)).toFixed(2);
      const y2 = (cy + rOuter * Math.sin(rad)).toFixed(2);
      const stroke = isMajor ? "var(--wp-accent)" : "var(--wp-tick-minor)";
      const width = isMajor ? 2.4 : 1.2;
      lines.push(`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" />`);
    }
    swTicksGroup.innerHTML = lines.join("");
  }

  // =========================================================================
  // 2. TAB SWITCHING & LIVE HEADER STATUS + ALARM FAB VISIBILITY
  // =========================================================================
  let activeTab = "stopwatch";
  let swRunning = false;
  let swElapsed = 0;
  let timerRunning = false;
  let alarms = (() => {
    try {
      const raw = JSON.parse(localStorage.getItem("taskora_alarms") || "null");
      if (Array.isArray(raw)) return raw;
      const d = JSON.parse(localStorage.getItem("taskora-screens-v1") || "{}");
      return Array.isArray(d.alarms) ? d.alarms : (d.alarm?.time ? [{ ...d.alarm, id: "legacy-" + Date.now(), enabled: true }] : []);
    } catch {
      return [];
    }
  })();

  function syncFabVisibility() {
    const visible = panel.classList.contains("active") && activeTab === "alarm";
    alarmFab.hidden = !visible;
  }

  function updateHeaderStatus() {
    const el = $("bpHeaderStatus");
    if (!el) return;
    if (activeTab === "stopwatch") {
      el.textContent = swRunning ? "Running" : (swElapsed > 0 ? "Paused" : "Ready");
    } else if (activeTab === "timer") {
      el.textContent = timerRunning ? "Focusing" : "Ready";
    } else {
      const activeCount = alarms.filter((a) => a.enabled !== false && a.time).length;
      el.textContent = activeCount === 0 ? "No Alarms" : `${activeCount} Active`;
    }
  }

  function switchTab(tab) {
    activeTab = TAB_ORDER.includes(tab) ? tab : "stopwatch";
    const idx = TAB_ORDER.indexOf(activeTab);
    const slider = $("bpTabSlider");
    if (slider) slider.style.transform = `translateX(${idx * 100}%)`;
    panel.querySelectorAll("[data-watch-tab]").forEach((b) => {
      const on = b.dataset.watchTab === activeTab;
      b.classList.toggle("active", on);
      b.setAttribute("aria-selected", String(on));
    });
    panel.querySelectorAll("[data-watch-pane]").forEach((p) => {
      p.classList.toggle("active", p.dataset.watchPane === activeTab);
    });
    syncFabVisibility();
    updateHeaderStatus();
  }

  panel.querySelectorAll("[data-watch-tab]").forEach((btn) => {
    btn.addEventListener("click", () => switchTab(btn.dataset.watchTab));
  });

  new MutationObserver(() => {
    syncFabVisibility();
    if (panel.classList.contains("active")) {
      updateHeaderStatus();
    }
  }).observe(panel, { attributes: true, attributeFilter: ["class"] });

  // =========================================================================
  // 3. STOPWATCH ENGINE (60FPS ORBITING DOT + LAPS)
  // =========================================================================
  let swStart = 0;
  let swFrame = 0;
  let lastLap = 0;
  let laps = [];

  const fmtSw = (ms) => {
    const totalCs = Math.floor(Math.max(0, ms) / 10);
    const cs = totalCs % 100;
    const totalSec = Math.floor(totalCs / 100);
    const sec = totalSec % 60;
    const min = Math.floor(totalSec / 60);
    return `${pad2(min)}:${pad2(sec)}.${pad2(cs)}`;
  };
  const swValue = () => swElapsed + (swRunning ? performance.now() - swStart : 0);

  function renderStopwatchUI(ms) {
    $("stopwatchReadout").textContent = fmtSw(ms);
    const deg = ((ms / 1000) % 60) * 6;
    $("bpSwOrbit").setAttribute("transform", `rotate(${deg.toFixed(2)} 140 140)`);
  }

  function swTick() {
    if (!swRunning) return;
    renderStopwatchUI(swValue());
    swFrame = requestAnimationFrame(swTick);
  }

  function renderLaps() {
    const card = $("lapCard");
    card.hidden = laps.length === 0;
    $("lapCount").textContent = String(laps.length);
    $("bpSwTeleLaps").textContent = String(laps.length);
    $("bpSwTeleLast").textContent = laps.length ? fmtSw(laps[laps.length - 1].split) : "--:--.--";
    $("lapList").innerHTML = [...laps].reverse().map((l, i) => `
      <div class="bp-lap-row">
        <span class="bp-lap-idx">Lap ${pad2(laps.length - i)}</span>
        <span class="bp-lap-split">+${fmtSw(l.split)}</span>
        <span class="bp-lap-total">${fmtSw(l.total)}</span>
      </div>
    `).join("");
  }

  $("swToggle").addEventListener("click", () => {
    if (swRunning) {
      swElapsed = swValue();
      swRunning = false;
      cancelAnimationFrame(swFrame);
      $("swToggle").textContent = "Resume";
      $("swToggle").classList.remove("is-running");
    } else {
      swStart = performance.now();
      swRunning = true;
      $("swToggle").textContent = "Pause";
      $("swToggle").classList.add("is-running");
      swFrame = requestAnimationFrame(swTick);
    }
    $("swLap").disabled = !swRunning;
    updateHeaderStatus();
  });

  $("swReset").addEventListener("click", () => {
    swRunning = false;
    cancelAnimationFrame(swFrame);
    swElapsed = 0;
    lastLap = 0;
    laps = [];
    $("swToggle").textContent = "Start";
    $("swToggle").classList.remove("is-running");
    $("swLap").disabled = true;
    renderStopwatchUI(0);
    renderLaps();
    updateHeaderStatus();
  });

  $("swLap").addEventListener("click", () => {
    if (!swRunning) return;
    const total = swValue();
    laps.push({ total, split: total - lastLap });
    lastLap = total;
    renderLaps();
  });

  // =========================================================================
  // 4. TIMER ENGINE (4-PRESET ROW + CUSTOM POPUP + PROPORTIONAL 360° ORBIT)
  // =========================================================================
  const timerArc = $("timerProgress");
  const timerKnobGroup = $("timerKnobGroup");
  const preset15 = panel.querySelector('[data-preset="15"]');
  const preset60 = panel.querySelector('[data-preset="60"]');
  const presetCustomSlot = $("bpPresetCustomSlot");

  timerArc.style.strokeDasharray = String(TIMER_CIRC);
  timerArc.style.strokeDashoffset = String(TIMER_CIRC);

  let customTimerSec = (() => {
    try {
      const n = Number(localStorage.getItem(CUSTOM_TIMER_KEY));
      return Number.isFinite(n) && n > 0 ? Math.floor(n) : null;
    } catch {
      return null;
    }
  })();

  let timerTotalMs = 60 * 60 * 1000;
  let timerRemaining = timerTotalMs;
  let timerEnd = 0;
  let timerFrame = 0;
  let timerAudio = null;

  function fmtTimer(ms) {
    const totalSec = ms <= 0 ? 0 : Math.ceil(ms / 1000);
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return `${pad2(h)}:${pad2(m)}:${pad2(s)}`;
  }

  function fmtCustomLabel(sec) {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    if (h > 0 && m > 0) return `${h}h ${m}m`;
    if (h > 0) return `${h} hr`;
    if (m > 0 && s > 0) return `${m}m ${s}s`;
    if (m > 0) return `${m} min`;
    return `${s} sec`;
  }

  function updateCustomSlotLabel() {
    if (customTimerSec && customTimerSec > 0) {
      presetCustomSlot.textContent = fmtCustomLabel(customTimerSec);
      presetCustomSlot.classList.remove("is-empty-slot");
    } else {
      presetCustomSlot.textContent = "—";
      presetCustomSlot.classList.add("is-empty-slot");
    }
  }

  function updateTimerEndsAt() {
    const el = $("bpTimerTeleEnds");
    if (!timerRunning || timerRemaining <= 0) {
      el.textContent = "--:--";
      return;
    }
    const endDt = new Date(Date.now() + timerRemaining);
    let h = endDt.getHours();
    const ap = h >= 12 ? "PM" : "AM";
    h = h % 12 || 12;
    el.textContent = `${h}:${pad2(endDt.getMinutes())} ${ap}`;
  }

  function renderTimerUI() {
    $("timerReadout").textContent = fmtTimer(timerRemaining);
    const elapsedMs = Math.max(0, timerTotalMs - timerRemaining);
    const progress = timerTotalMs > 0 ? Math.min(1, elapsedMs / timerTotalMs) : 0;
    timerArc.style.strokeDashoffset = String(TIMER_CIRC * (1 - progress));
    const angleDeg = progress * 360;
    timerKnobGroup.setAttribute("transform", `rotate(${angleDeg.toFixed(3)} 140 140)`);
  }

  function gentleChime() {
    try {
      const C = window.AudioContext || window.webkitAudioContext;
      if (!C) return;
      timerAudio = new C();
      if (timerAudio.state === "suspended") timerAudio.resume();
      [660, 880, 1046].forEach((f, i) => {
        const o = timerAudio.createOscillator();
        const g = timerAudio.createGain();
        const t = timerAudio.currentTime + i * 0.22;
        o.type = "sine";
        o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t);
        g.gain.exponentialRampToValueAtTime(0.11, t + 0.03);
        g.gain.exponentialRampToValueAtTime(0.0001, t + 0.7);
        o.connect(g);
        g.connect(timerAudio.destination);
        o.start(t);
        o.stop(t + 0.72);
      });
    } catch {}
  }

  function completeTimer() {
    timerRunning = false;
    timerRemaining = 0;
    cancelAnimationFrame(timerFrame);
    $("timerToggle").textContent = "Start";
    $("timerToggle").classList.remove("is-running");
    updateTimerEndsAt();
    renderTimerUI();
    updateHeaderStatus();
    gentleChime();
    showModal("timerComplete");
  }

  function tickTimer() {
    if (!timerRunning) return;
    timerRemaining = Math.max(0, timerEnd - Date.now());
    if (timerRemaining <= 0) {
      completeTimer();
      return;
    }
    renderTimerUI();
    timerFrame = requestAnimationFrame(tickTimer);
  }

  function selectTimerDuration(seconds, activeBtn, labelText) {
    timerRunning = false;
    cancelAnimationFrame(timerFrame);
    timerTotalMs = Math.max(1000, seconds * 1000);
    timerRemaining = timerTotalMs;
    $("timerToggle").textContent = "Start";
    $("timerToggle").classList.remove("is-running");
    [preset15, preset60, presetCustomSlot].forEach((b) => b.classList.toggle("active", b === activeBtn));
    $("bpTimerTelePreset").textContent = labelText;
    updateTimerEndsAt();
    renderTimerUI();
    updateHeaderStatus();
  }

  preset15.addEventListener("click", () => selectTimerDuration(15 * 60, preset15, "15 min"));
  preset60.addEventListener("click", () => selectTimerDuration(60 * 60, preset60, "60 min"));
  presetCustomSlot.addEventListener("click", () => {
    if (customTimerSec && customTimerSec > 0) {
      selectTimerDuration(customTimerSec, presetCustomSlot, fmtCustomLabel(customTimerSec));
    } else {
      openTimerModal();
    }
  });

  function openTimerModal() {
    const secs = customTimerSec || Math.max(60, Math.round(timerTotalMs / 1000));
    $("durationHours").value = pad2(Math.min(23, Math.floor(secs / 3600)));
    $("durationMinutes").value = pad2(Math.floor((secs % 3600) / 60));
    $("durationSeconds").value = pad2(secs % 60);
    showModal("timerModal");
  }

  $("bpBtnCustomize").addEventListener("click", openTimerModal);
  $("timerEdit").addEventListener("click", openTimerModal);

  timerModal.querySelectorAll("[data-tstep]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const unit = btn.dataset.tstep;
      const dir = Number(btn.dataset.dir);
      const inp = unit === "h" ? $("durationHours") : unit === "m" ? $("durationMinutes") : $("durationSeconds");
      const max = unit === "h" ? 24 : 60;
      const next = (clamp(parseInt(inp.value, 10), 0, max - 1) + dir + max) % max;
      inp.value = pad2(next);
    });
  });

  timerModal.querySelectorAll("[data-qsec]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const sec = Number(btn.dataset.qsec);
      $("durationHours").value = pad2(Math.floor(sec / 3600));
      $("durationMinutes").value = pad2(Math.floor((sec % 3600) / 60));
      $("durationSeconds").value = pad2(sec % 60);
    });
  });

  $("durationSave").addEventListener("click", () => {
    const h = clamp(parseInt($("durationHours").value, 10), 0, 23);
    const m = clamp(parseInt($("durationMinutes").value, 10), 0, 59);
    const s = clamp(parseInt($("durationSeconds").value, 10), 0, 59);
    const totalSec = h * 3600 + m * 60 + s;
    if (totalSec <= 0) {
      toastMsg("Set a duration greater than 0 sec");
      $("durationSeconds").focus();
      return;
    }
    customTimerSec = totalSec;
    try { localStorage.setItem(CUSTOM_TIMER_KEY, String(totalSec)); } catch {}
    const label = fmtCustomLabel(totalSec);
    updateCustomSlotLabel();
    selectTimerDuration(totalSec, presetCustomSlot, label);
    hideModal("timerModal");
    toastMsg(`Custom timer set: ${label}`);
  });

  $("timerToggle").addEventListener("click", () => {
    if (timerRunning) {
      timerRemaining = Math.max(0, timerEnd - Date.now());
      timerRunning = false;
      cancelAnimationFrame(timerFrame);
      $("timerToggle").textContent = "Resume";
      $("timerToggle").classList.remove("is-running");
      updateTimerEndsAt();
      renderTimerUI();
    } else {
      if (timerRemaining <= 0) timerRemaining = timerTotalMs;
      timerEnd = Date.now() + timerRemaining;
      timerRunning = true;
      $("timerToggle").textContent = "Pause";
      $("timerToggle").classList.add("is-running");
      updateTimerEndsAt();
      timerFrame = requestAnimationFrame(tickTimer);
    }
    updateHeaderStatus();
  });

  $("timerReset").addEventListener("click", () => {
    timerRunning = false;
    cancelAnimationFrame(timerFrame);
    timerRemaining = timerTotalMs;
    $("timerToggle").textContent = "Start";
    $("timerToggle").classList.remove("is-running");
    updateTimerEndsAt();
    renderTimerUI();
    updateHeaderStatus();
  });

  $("timerAdd").addEventListener("click", () => {
    timerTotalMs += 60000;
    timerRemaining += 60000;
    if (timerRunning) timerEnd += 60000;
    updateTimerEndsAt();
    renderTimerUI();
    toastMsg("Added +1 minute");
  });

  $("timerRestart").addEventListener("click", () => {
    hideModal("timerComplete");
    timerRemaining = timerTotalMs;
    timerEnd = Date.now() + timerRemaining;
    timerRunning = true;
    $("timerToggle").textContent = "Pause";
    $("timerToggle").classList.add("is-running");
    updateTimerEndsAt();
    updateHeaderStatus();
    timerFrame = requestAnimationFrame(tickTimer);
  });

  $("timerDone").addEventListener("click", () => hideModal("timerComplete"));

  // =========================================================================
  // 5. ALARM ENGINE, PERSISTENCE & REDESIGNED BOTTOM SHEET
  // =========================================================================
  let editingAlarmId = null;
  let alAmPm = "AM";
  let alDays = [];
  let selectedTune = 0;
  let previewTune = null;
  let previewAudio = null;
  let previewTimer = null;
  let ringAudio = null;
  let ringInterval = null;
  let currentRinging = null;

  function persistAlarms() {
    localStorage.setItem("taskora_alarms", JSON.stringify(alarms));
    let d = {};
    try { d = JSON.parse(localStorage.getItem("taskora-screens-v1") || "{}"); } catch {}
    d.alarms = alarms;
    d.alarm = alarms[0] || null;
    localStorage.setItem("taskora-screens-v1", JSON.stringify(d));
    if (window.taskoraCloud?.getUser?.() && window.taskoraCloud.saveAlarms) {
      window.taskoraCloud.saveAlarms(alarms).catch((e) => console.warn("Alarm sync failed", e));
    }
    window.dispatchEvent(new CustomEvent("taskora-alarms-changed", { detail: { alarms } }));
  }

  function splitTime12(time24) {
    const [rawH, rawM] = String(time24 || "07:00").split(":").map(Number);
    const h24 = Number.isFinite(rawH) ? rawH : 7;
    const min = Number.isFinite(rawM) ? rawM : 0;
    const ampm = h24 >= 12 ? "PM" : "AM";
    const hour12 = h24 % 12 || 12;
    return { hour12, min, ampm };
  }

  function toTime24(hour12, min, ampm) {
    let h = clamp(hour12, 1, 12);
    if (ampm === "AM") h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
    return `${pad2(h)}:${pad2(clamp(min, 0, 59))}`;
  }

  function timeLabel(time24) {
    const { hour12, min, ampm } = splitTime12(time24);
    return `${pad2(hour12)}:${pad2(min)} ${ampm}`;
  }

  function nextDate(a) {
    const [h, m] = String(a.time || "00:00").split(":").map(Number);
    const now = new Date();
    const d = new Date(now);
    d.setHours(h || 0, m || 0, 0, 0);
    if (Array.isArray(a.days) && a.days.length) {
      for (let n = 0; n < 8; n++) {
        const day = (d.getDay() + 6) % 7;
        if (d > now && a.days.includes(day)) return d;
        d.setDate(d.getDate() + 1);
      }
    } else if (d <= now) {
      d.setDate(d.getDate() + 1);
    }
    return d;
  }

  function fmtRepeat(days) {
    if (!Array.isArray(days) || days.length === 0) return "Once";
    if (days.length === 7) return "Everyday";
    return days.map((i) => DAY_NAMES[i]).join(", ");
  }

  function stopTunePreview() {
    if (previewTimer) clearInterval(previewTimer);
    previewTimer = null;
    if (previewAudio) {
      previewAudio.close().catch(() => {});
      previewAudio = null;
    }
    previewTune = null;
    renderTuneSelection();
  }

  function playTune(index, loop = true) {
    stopTunePreview();
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return;
    try {
      previewAudio = new C();
      if (previewAudio.state === "suspended") previewAudio.resume();
      const ctx = previewAudio;
      const notes = tuneMelodies[index] || tuneMelodies[0];
      const playPhrase = () => {
        if (!previewAudio) return;
        notes.forEach((freq, i) => {
          const t = ctx.currentTime + i * 0.34;
          const o = ctx.createOscillator();
          const g = ctx.createGain();
          o.type = index === 3 ? "triangle" : "sine";
          o.frequency.value = freq;
          g.gain.setValueAtTime(0.0001, t);
          g.gain.exponentialRampToValueAtTime(0.095, t + 0.035);
          g.gain.exponentialRampToValueAtTime(0.0001, t + 0.29);
          o.connect(g);
          g.connect(ctx.destination);
          o.start(t);
          o.stop(t + 0.31);
        });
      };
      previewTune = index;
      playPhrase();
      if (loop) previewTimer = setInterval(playPhrase, notes.length * 340 + 250);
      renderTuneSelection();
    } catch (error) {
      console.warn("Tune preview unavailable", error);
      stopTunePreview();
    }
  }

  function renderTuneSelection() {
    const list = $("alarmTuneList");
    if (!list) return;
    list.innerHTML = tuneNames.map((name, idx) => {
      const isSelected = idx === selectedTune;
      const isPlaying = idx === previewTune;
      return `
        <div class="bp-tune-row${isSelected ? " active" : ""}" data-tune-row="${idx}">
          <div class="bp-tune-left">
            <button type="button" class="bp-tune-play" data-preview-tune="${idx}" aria-label="${isPlaying ? "Stop" : "Play"} ${esc(name)} preview">
              ${isPlaying ? SVG_STOP : SVG_PLAY}
            </button>
            <span class="bp-tune-name">${esc(name)}</span>
          </div>
          <span class="bp-tune-check" aria-hidden="true">${isSelected ? SVG_CHK : ""}</span>
        </div>
      `;
    }).join("");

    list.querySelectorAll("[data-tune-row]").forEach((row) => {
      row.addEventListener("click", () => {
        selectedTune = Number(row.dataset.tuneRow);
        renderTuneSelection();
      });
    });

    list.querySelectorAll("[data-preview-tune]").forEach((btn) => {
      btn.addEventListener("click", (e) => {
        e.stopPropagation();
        const idx = Number(btn.dataset.previewTune);
        selectedTune = idx;
        if (previewTune === idx) stopTunePreview();
        else playTune(idx, true);
      });
    });
  }

  function syncAlarmFormState() {
    alarmModal.querySelectorAll("[data-bp-ampm]").forEach((b) => {
      const on = b.dataset.bpAmpm === alAmPm;
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    alarmModal.querySelectorAll("[data-repeat-mode]").forEach((b) => {
      const on = (alDays.length === 0 && b.dataset.repeatMode === "once") ||
        (alDays.length === 7 && b.dataset.repeatMode === "everyday");
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
    alarmModal.querySelectorAll("[data-repeat-day]").forEach((b) => {
      const on = alDays.includes(Number(b.dataset.repeatDay));
      b.classList.toggle("active", on);
      b.setAttribute("aria-pressed", String(on));
    });
  }

  function renderAlarms() {
    const host = $("watchAlarmCards");
    host.innerHTML = "";
    const active = alarms
      .filter((a) => a.enabled !== false && a.time)
      .sort((a, b) => nextDate(a) - nextDate(b));

    if (active.length) {
      const n = active[0];
      const delta = Math.max(0, nextDate(n) - Date.now());
      const mins = Math.floor(delta / 60000);
      const hrs = Math.floor(mins / 60);
      $("nextAlarm").textContent = `Next alarm · ${timeLabel(n.time)} — in ${hrs ? hrs + "h " : ""}${mins % 60}m`;
    } else {
      $("nextAlarm").textContent = "No active alarms";
    }

    $("alarmEmpty").hidden = alarms.length > 0;

    alarms.slice().sort((a, b) => String(a.time).localeCompare(String(b.time))).forEach((a) => {
      const { hour12, min, ampm } = splitTime12(a.time);
      const isOn = a.enabled !== false;
      const card = document.createElement("article");
      card.className = `bp-card bp-alarm-card${isOn ? " is-on" : ""}`;
      card.innerHTML = `
        <div class="bp-alarm-bar" aria-hidden="true"></div>
        <div class="bp-alarm-main">
          <div class="bp-alarm-time-row">
            <span class="bp-alarm-digits">${pad2(hour12)}:${pad2(min)}</span>
            <span class="bp-alarm-ampm">${ampm}</span>
          </div>
          <div class="bp-alarm-label">${esc(a.name || a.label || "Alarm")}</div>
          <div class="bp-alarm-meta">${esc(fmtRepeat(a.days))} • ${esc(tuneNames[clamp(Number(a.tune) || 0, 0, 3)])}</div>
        </div>
        <div class="bp-alarm-right">
          <button type="button" class="bp-switch${isOn ? " is-on" : ""}" role="switch" aria-checked="${isOn}" aria-label="Toggle alarm"></button>
          <button type="button" class="bp-alarm-more" aria-label="Edit or delete alarm">⋯</button>
        </div>
      `;

      const swBtn = card.querySelector(".bp-switch");
      swBtn.addEventListener("click", () => {
        a.enabled = !isOn;
        persistAlarms();
        renderAlarms();
        if (a.enabled && window.TaskoraAlarm?.schedule) window.TaskoraAlarm.schedule(a).catch((err) => console.warn(err));
        else if (window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(a).catch(() => {});
      });

      const moreBtn = card.querySelector(".bp-alarm-more");
      moreBtn.addEventListener("click", (e) => {
        e.stopPropagation();
        panel.querySelectorAll(".bp-alarm-menu").forEach((m) => m.remove());
        const menu = document.createElement("div");
        menu.className = "bp-alarm-menu";
        menu.innerHTML = '<button type="button" data-action="edit">Edit</button><button type="button" data-action="delete" class="is-del">Delete</button>';
        card.append(menu);
        menu.querySelector('[data-action="edit"]').addEventListener("click", () => {
          menu.remove();
          openAlarmEditor(a);
        });
        menu.querySelector('[data-action="delete"]').addEventListener("click", () => {
          menu.remove();
          if (window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(a).catch(() => {});
          alarms = alarms.filter((x) => x.id !== a.id);
          persistAlarms();
          renderAlarms();
          toastMsg("Alarm deleted");
        });
        setTimeout(() => {
          document.addEventListener("click", function closeMenu(ev) {
            if (!menu.contains(ev.target) && ev.target !== moreBtn) {
              menu.remove();
              document.removeEventListener("click", closeMenu);
            }
          });
        }, 0);
      });

      host.append(card);
    });

    updateHeaderStatus();
  }

  function openAlarmEditor(a) {
    stopTunePreview();
    editingAlarmId = a?.id || null;
    $("alarmModalTitle").textContent = a ? "Edit Alarm" : "New Alarm";
    const t = splitTime12(a?.time || "07:00");
    $("bpAlHour").value = pad2(t.hour12);
    $("bpAlMin").value = pad2(t.min);
    alAmPm = t.ampm;
    alDays = Array.isArray(a?.days) ? [...a.days] : [];
    selectedTune = clamp(Number(a?.tune) || 0, 0, 3);
    $("watchAlarmLabel").value = a?.name || a?.label || "";
    $("alarmDeleteCurrent").hidden = !a;
    syncAlarmFormState();
    renderTuneSelection();
    showModal("alarmModal");
  }

  alarmFab.addEventListener("click", () => openAlarmEditor(null));

  alarmModal.querySelectorAll("[data-astep]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const unit = btn.dataset.astep;
      const dir = Number(btn.dataset.dir);
      if (unit === "h") {
        let v = clamp(parseInt($("bpAlHour").value, 10), 1, 12) + dir;
        if (v > 12) v = 1;
        if (v < 1) v = 12;
        $("bpAlHour").value = pad2(v);
      } else {
        const v = (clamp(parseInt($("bpAlMin").value, 10), 0, 59) + dir + 60) % 60;
        $("bpAlMin").value = pad2(v);
      }
    });
  });

  alarmModal.querySelectorAll("[data-bp-ampm]").forEach((btn) => {
    btn.addEventListener("click", () => {
      alAmPm = btn.dataset.bpAmpm;
      syncAlarmFormState();
    });
  });

  alarmModal.querySelectorAll("[data-repeat-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      alDays = btn.dataset.repeatMode === "everyday" ? [0, 1, 2, 3, 4, 5, 6] : [];
      syncAlarmFormState();
    });
  });

  alarmModal.querySelectorAll("[data-repeat-day]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const d = Number(btn.dataset.repeatDay);
      if (alDays.includes(d)) alDays = alDays.filter((x) => x !== d);
      else alDays = [...alDays, d].sort((a, b) => a - b);
      syncAlarmFormState();
    });
  });

  $("alarmDeleteCurrent").addEventListener("click", () => {
    if (!editingAlarmId) return;
    stopTunePreview();
    const old = alarms.find((x) => x.id === editingAlarmId);
    if (old && window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(old).catch(() => {});
    alarms = alarms.filter((x) => x.id !== editingAlarmId);
    persistAlarms();
    renderAlarms();
    hideModal("alarmModal");
    toastMsg("Alarm deleted");
  });

  $("alarmForm").addEventListener("submit", (e) => {
    e.preventDefault();
    stopTunePreview();
    const hour12 = clamp(parseInt($("bpAlHour").value, 10), 1, 12);
    const min = clamp(parseInt($("bpAlMin").value, 10), 0, 59);
    const time = toTime24(hour12, min, alAmPm);
    const labelText = $("watchAlarmLabel").value.trim();
    const days = [...alDays].sort((a, b) => a - b);
    const a = {
      id: editingAlarmId || ("alarm-" + Date.now() + "-" + Math.random().toString(36).slice(2, 7)),
      time,
      name: labelText,
      label: labelText,
      days,
      repeatMode: days.length === 0 ? "once" : days.length === 7 ? "everyday" : "custom",
      tune: selectedTune,
      enabled: true,
      scheduleIds: []
    };
    const old = alarms.find((x) => x.id === editingAlarmId);
    if (old && window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(old).catch(() => {});
    if (old) alarms = alarms.map((x) => (x.id === editingAlarmId ? a : x));
    else alarms.push(a);
    persistAlarms();
    renderAlarms();
    if (window.TaskoraAlarm?.schedule) {
      window.TaskoraAlarm.schedule(a).catch((err) => console.warn("Native alarm schedule:", err));
    }
    hideModal("alarmModal");
    toastMsg(old ? `Updated alarm • ${timeLabel(time)}` : `Alarm set • ${timeLabel(time)}`);
  });

  function alarmTone() {
    const tune = clamp(Number(currentRinging?.tune) || 0, 0, 3);
    playTune(tune, true);
    ringAudio = previewAudio;
    ringInterval = previewTimer;
  }

  function stopAlarmSound() {
    stopTunePreview();
    ringInterval = null;
    ringAudio = null;
  }

  function ring(a) {
    currentRinging = a;
    stopAlarmSound();
    $("ringingAlarmTitle").textContent = a.name || a.label || "Alarm";
    $("ringingAlarmTime").textContent = timeLabel(a.time);
    showModal("alarmRinging");
    alarmTone();
  }

  function checkAlarms() {
    if (currentRinging) return;
    const now = new Date();
    const key = `${now.getFullYear()}-${now.getMonth()}-${now.getDate()}`;
    const hm = `${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
    const day = (now.getDay() + 6) % 7;
    for (const a of alarms) {
      if (a.enabled === false || a.time !== hm || (a.days?.length && !a.days.includes(day))) continue;
      if (a.lastFired === key) continue;
      a.lastFired = key;
      if (!a.days?.length) a.enabled = false;
      persistAlarms();
      if (!a.days?.length && window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(a).catch(() => {});
      ring(a);
      renderAlarms();
      break;
    }
  }

  $("alarmDismiss").addEventListener("click", () => {
    stopAlarmSound();
    if (currentRinging && !currentRinging.days?.length) {
      currentRinging.enabled = false;
      persistAlarms();
      if (window.TaskoraAlarm?.cancel) window.TaskoraAlarm.cancel(currentRinging).catch(() => {});
    }
    currentRinging = null;
    renderAlarms();
    hideModal("alarmRinging");
  });

  $("alarmSnooze").addEventListener("click", () => {
    const a = currentRinging;
    if (!a) return;
    stopAlarmSound();
    currentRinging = null;
    hideModal("alarmRinging");
    setTimeout(() => ring(a), 300000);
  });

  setInterval(checkAlarms, 1000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) {
      checkAlarms();
      renderAlarms();
      if (timerRunning) tickTimer();
    }
  });

  window.addEventListener("taskora-auth-state", async (e) => {
    if (!e.detail?.signedIn) return;
    try {
      const remote = await window.taskoraCloud?.loadAlarms?.();
      if (Array.isArray(remote) && remote.length) {
        alarms = remote;
        persistAlarms();
        renderAlarms();
      }
    } catch (err) {
      console.warn("Alarm restore failed", err);
    }
  });

  window.addEventListener("taskora-history-pop", (event) => {
    const overlays = Array.isArray(event.detail?.state?.overlays) ? event.detail.state.overlays : [];
    ["timerModal", "alarmModal", "timerComplete", "alarmRinging"].forEach((id) => {
      if (!overlays.includes(id) && $(id) && !$(id).hidden) {
        if (id === "alarmModal") stopTunePreview();
        if (id === "alarmRinging") {
          stopAlarmSound();
          currentRinging = null;
        }
        hideModal(id);
      }
    });
  });

  // Initial render
  updateCustomSlotLabel();
  renderStopwatchUI(0);
  renderLaps();
  renderTimerUI();
  renderAlarms();
  syncFabVisibility();
  updateHeaderStatus();
})();