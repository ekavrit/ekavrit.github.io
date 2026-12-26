/* ============================================================================
   EKAVRIT — More ("01 Bento Hub" Glass SaaS)
   Preserves 100% of existing tool routes by delegating every Bento card click
   directly to the matching legacy .more-tile button created by taskora-screens.js.
   ============================================================================ */
(() => {
  "use strict";

  const SVG_ARROW = '<svg class="mh-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';

  const SVG_WATCH = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="13" r="8"/><path d="M12 9v4l2.5 1.5"/><path d="M9 2h6"/><path d="M12 2v3"/></svg>';

  const SVG_FORMULA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 20h18L3 4v16z"/><path d="M7 16v-4.5L11.5 16H7z"/></svg>';

  const SVG_SONGFY = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>';

  const SVG_NOTES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.5 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z"/><polyline points="14 2 14 8 20 8"/><line x1="8" y1="13" x2="16" y2="13"/><line x1="8" y1="17" x2="13" y2="17"/></svg>';

  const SVG_GAMES = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="6" width="20" height="12" rx="4"/><path d="M6 12h4"/><path d="M8 10v4"/><circle cx="15.5" cy="11" r="1" fill="currentColor"/><circle cx="17.5" cy="13" r="1" fill="currentColor"/></svg>';

  const SVG_MOTIVATION = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/><path d="M12 7v4"/><path d="M10 9h4"/></svg>';

  const FALLBACK_QUOTE = "“A little progress each day adds up to big results.”";

  const $ = (id) => document.getElementById(id);

  function getQuotePreview() {
    const daily = ($("dailyQuote")?.textContent || "").trim();
    if (daily) return daily;
    const legacy = ($("quoteText")?.textContent || "").trim();
    if (legacy) return legacy.startsWith("“") ? legacy : `“${legacy}”`;
    return FALLBACK_QUOTE;
  }

  function triggerLegacyTile(view, selector) {
    const targetBtn = view?.querySelector(`.more-grid ${selector}`);
    if (targetBtn && typeof targetBtn.click === "function") {
      targetBtn.click();
    }
  }

  function syncSongfyStatus() {
    const lbl = $("ekMoreEqLbl");
    if (!lbl) return;
    const panel = $("songfyPanel");
    const playing = !!(panel && [...panel.querySelectorAll("audio")].some((a) => !a.paused && !a.ended));
    lbl.textContent = playing ? "Playing" : "Open";
  }

  function syncQuotePreview() {
    const el = $("ekMoreQuotePreview");
    if (el) el.textContent = getQuotePreview();
  }

  function buildUI() {
    const view = $("moreView");
    if (!view || view.dataset.ekMoreReady === "1") return;
    view.dataset.ekMoreReady = "1";
    view.classList.add("ek-more-view");

    const root = document.createElement("div");
    root.id = "ekMoreRoot";
    root.className = "ek-mh-root";
    root.innerHTML = `
      <header class="mh-header mh-stagger" style="--mh-i:0">
        <p class="mh-eyebrow">A FEW EXTRA THINGS</p>
        <h1 class="mh-title">More</h1>
        <p class="mh-subtitle">Sab kuch ek jagah</p>
      </header>

      <div class="mh-grid" aria-label="More tools">
        <button type="button" class="mh-tile mh-hero mh-stagger" style="--mh-i:1" data-mh-target=".tile-watch" aria-label="Watch: Stopwatch, Timer and Alarm">
          <div class="mh-hero-top">
            <span class="mh-badge" aria-hidden="true">${SVG_WATCH}</span>
            ${SVG_ARROW}
          </div>
          <div class="mh-hero-body">
            <div class="mh-hero-pill-row">
              <span class="mh-pill"><span class="mh-dot" aria-hidden="true"></span>Ready</span>
            </div>
            <span class="mh-tile-title">Watch</span>
            <span class="mh-tile-sub">Stopwatch • Timer • Alarm</span>
          </div>
        </button>

        <button type="button" class="mh-tile mh-hero mh-stagger" style="--mh-i:2" data-mh-target=".tile-formula" aria-label="Formula Sheet: Class 5 to 12 NCERT PDF">
          <div class="mh-hero-top">
            <span class="mh-badge" aria-hidden="true">${SVG_FORMULA}</span>
            ${SVG_ARROW}
          </div>
          <div class="mh-hero-body">
            <div class="mh-hero-pill-row">
              <span class="mh-pill">NCERT PDF</span>
            </div>
            <span class="mh-tile-title">Formula Sheet</span>
            <span class="mh-tile-sub">Class 5–12</span>
          </div>
        </button>

        <button type="button" class="mh-tile mh-wide mh-stagger" style="--mh-i:3" data-mh-target=".tile-songfy" aria-label="Songfy: Study-time music">
          <span class="mh-badge" aria-hidden="true">${SVG_SONGFY}</span>
          <span class="mh-wide-mid">
            <span class="mh-tile-title">Songfy</span>
            <span class="mh-tile-sub">Study-time music</span>
          </span>
          <span class="mh-eq-wrap" aria-hidden="true">
            <span class="mh-eq-label" id="ekMoreEqLbl">Open</span>
            <span class="mh-eq-bars">
              <span class="mh-eq-bar"></span>
              <span class="mh-eq-bar"></span>
              <span class="mh-eq-bar"></span>
              <span class="mh-eq-bar"></span>
            </span>
          </span>
        </button>

        <button type="button" class="mh-tile mh-compact mh-stagger" style="--mh-i:4" data-mh-target=".tile-notes" aria-label="Notes: Ideas worth keeping">
          <span class="mh-badge" aria-hidden="true">${SVG_NOTES}</span>
          <span>
            <span class="mh-tile-title">Notes</span>
            <span class="mh-tile-sub">Ideas worth keeping</span>
          </span>
        </button>

        <button type="button" class="mh-tile mh-compact mh-stagger" style="--mh-i:5" data-mh-target=".tile-games" aria-label="Games: Tic-Tac-Toe">
          <span class="mh-badge" aria-hidden="true">${SVG_GAMES}</span>
          <span>
            <span class="mh-tile-title">Games</span>
            <span class="mh-tile-sub">Tic-Tac-Toe</span>
          </span>
        </button>

        <button type="button" class="mh-tile mh-motivation mh-stagger" style="--mh-i:6" data-mh-target=".tile-motivation" aria-label="Motivation: Daily quote">
          <span class="mh-badge" aria-hidden="true">${SVG_MOTIVATION}</span>
          <span class="mh-wide-mid">
            <span class="mh-tile-title">Motivation</span>
            <span class="mh-tile-sub">Daily quote</span>
            <span class="mh-quote" id="ekMoreQuotePreview"></span>
          </span>
        </button>
      </div>
    `;

    view.prepend(root);

    root.querySelectorAll("[data-mh-target]").forEach((btn) => {
      btn.addEventListener("click", () => {
        triggerLegacyTile(view, btn.dataset.mhTarget);
      });
    });

    // Keep Songfy equalizer label synced to real playback state
    document.addEventListener("play", syncSongfyStatus, true);
    document.addEventListener("pause", syncSongfyStatus, true);
    document.addEventListener("ended", syncSongfyStatus, true);

    new MutationObserver(() => {
      if (view.classList.contains("active")) {
        syncQuotePreview();
        syncSongfyStatus();
      }
    }).observe(view, { attributes: true, attributeFilter: ["class"] });

    syncQuotePreview();
    syncSongfyStatus();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", buildUI, { once: true });
  } else {
    buildUI();
  }
})();
