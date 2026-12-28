/* EKAVRIT — Curved Notch 5-Item Bottom Nav, Damped Spring SVG Valley,
   60fps Directional Screen Swap, and Touch Horizontal Swipe Engine.
   Preserves all existing .bottom-nav / .nav-item / data-nav / #profileNav hooks. */
(() => {
  "use strict";

  const navEl = document.querySelector(".bottom-nav");
  const stageEl = document.querySelector("main");
  if (!navEl || !stageEl) return;

  const TABS = [
    {
      id: "dashboardView",
      label: "Home",
      svg: (sz, sw) =>
        `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>`
    },
    {
      id: "tasksView",
      label: "Tasks",
      svg: (sz, sw) =>
        `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="6" height="6" rx="1.5"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/></svg>`
    },
    {
      id: "moreView",
      label: "More",
      svg: (sz, sw) =>
        `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/></svg>`
    },
    {
      id: "timetableView",
      label: "Planner",
      svg: (sz, sw) =>
        `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`
    },
    {
      id: "profilePanel",
      label: "Profile",
      svg: (sz, sw) =>
        `<svg width="${sz}" height="${sz}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>`
    }
  ];

  const PRIMARY_ORDER = TABS.map(t => t.id);
  const SECONDARY_OWNER = {
    overviewView: 0,
    calculatorView: 0,
    communityView: 0,
    notesView: 2,
    watchPanel: 2,
    formulaPanel: 2,
    gamePanel: 2,
    songfyPanel: 2,
    motivationPanel: 2,
    settingsView: 4
  };
  const SWAP_CLASSES = [
    "ek-page-enter-right",
    "ek-page-enter-left",
    "ek-page-exit-left",
    "ek-page-exit-right"
  ];
  const SWAP_MS = 340;
  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

  navEl.classList.add("ek-curved-nav");
  if (!navEl.id) navEl.id = "ekCurvedNav";
  stageEl.classList.add("ek-stage");

  // Ensure SVG valley layer, floating orb, and .ek-nav-items wrapper exist
  let svgEl = navEl.querySelector("#ekNotchSvg");
  if (!svgEl) {
    const svgNS = "http://www.w3.org/2000/svg";
    svgEl = document.createElementNS(svgNS, "svg");
    svgEl.setAttribute("class", "ek-notch-svg");
    svgEl.setAttribute("id", "ekNotchSvg");
    svgEl.setAttribute("aria-hidden", "true");
    svgEl.innerHTML =
      '<defs><linearGradient id="ekCurvedValleyGrad" x1="0%" y1="0%" x2="100%" y2="0%">' +
      '<stop offset="0%" stop-color="var(--ek-cn-accent, #34D399)" stop-opacity="0" />' +
      '<stop offset="50%" stop-color="var(--ek-cn-accent, #34D399)" stop-opacity="0.95" />' +
      '<stop offset="100%" stop-color="var(--ek-cn-accent, #34D399)" stop-opacity="0" />' +
      "</linearGradient></defs>" +
      '<path class="ek-bar-path" id="ekBarPath" />' +
      '<path class="ek-valley-glow-path" id="ekGlowPath" />';
    navEl.prepend(svgEl);
  }

  let orbEl = navEl.querySelector("#ekActiveOrb");
  if (!orbEl) {
    orbEl = document.createElement("div");
    orbEl.className = "ek-active-orb";
    orbEl.id = "ekActiveOrb";
    orbEl.setAttribute("aria-hidden", "true");
    orbEl.innerHTML = '<span class="ek-orb-icon-wrap" id="ekOrbIconWrap"></span>';
    navEl.appendChild(orbEl);
  }

  let navItemsEl = navEl.querySelector(".ek-nav-items");
  if (!navItemsEl) {
    navItemsEl = document.createElement("div");
    navItemsEl.className = "ek-nav-items";
    Array.from(navEl.querySelectorAll(":scope > .nav-item")).forEach(btn =>
      navItemsEl.appendChild(btn)
    );
    navEl.appendChild(navItemsEl);
  }

  const barPathEl = navEl.querySelector("#ekBarPath");
  const glowPathEl = navEl.querySelector("#ekGlowPath");
  const orbIconWrap = navEl.querySelector("#ekOrbIconWrap");
  const navBtns = Array.from(navItemsEl.querySelectorAll(".nav-item"));
  if (!barPathEl || !glowPathEl || !orbIconWrap || navBtns.length !== TABS.length) return;

  // Upgrade resting button icons to crisp unified inline SVGs while preserving handlers & labels
  navBtns.forEach((btn, idx) => {
    const iconSpan = btn.querySelector("span");
    if (iconSpan) iconSpan.innerHTML = TABS[idx].svg(20, 2);
  });

  function buildNotchPath(w, h, cx) {
    const r = 24;
    const hw = 48;
    const depth = 37;
    const rL = Math.min(r, Math.max(6, cx - 34));
    const rR = Math.min(r, Math.max(6, w - cx - 34));
    const xL = Math.max(rL, cx - hw);
    const xR = Math.min(w - rR, cx + hw);
    const cpL1 = Math.max(xL, cx - 31);
    const cpL2 = cx - 31;
    const cpR1 = cx + 31;
    const cpR2 = Math.min(xR, cx + 31);

    const barD = [
      `M 0 ${rL}`,
      `Q 0 0 ${rL} 0`,
      `L ${xL} 0`,
      `C ${cpL1} 0 ${cpL2} ${depth} ${cx} ${depth}`,
      `C ${cpR1} ${depth} ${cpR2} 0 ${xR} 0`,
      `L ${w - rR} 0`,
      `Q ${w} 0 ${w} ${rR}`,
      `L ${w} ${h - r}`,
      `Q ${w} ${h} ${w - r} ${h}`,
      `L ${r} ${h}`,
      `Q 0 ${h} 0 ${h - r}`,
      "Z"
    ].join(" ");

    const glowD = `M ${xL} 0 C ${cpL1} 0 ${cpL2} ${depth} ${cx} ${depth} C ${cpR1} ${depth} ${cpR2} 0 ${xR} 0`;
    return { barD, glowD };
  }

  let currentView = document.querySelector(".view.active")?.id || "dashboardView";
  let activeIdx = resolveIndexForView(currentView);
  let lastOrbIdx = -1;
  let currentCx = 0;
  let targetCx = 0;
  let velocity = 0;
  let rafId = 0;
  let navW = 0;
  let navH = 68;
  let swapTimer = 0;
  let lastNavKey = "";

  function resolveIndexForView(viewId) {
    const direct = PRIMARY_ORDER.indexOf(viewId);
    if (direct >= 0) return direct;
    if (Object.prototype.hasOwnProperty.call(SECONDARY_OWNER, viewId)) {
      return SECONDARY_OWNER[viewId];
    }
    const activeBtn = navEl.querySelector(".nav-item.active");
    const btnIdx = navBtns.indexOf(activeBtn);
    return btnIdx >= 0 ? btnIdx : activeIdx >= 0 ? activeIdx : 0;
  }

  function getTabCenterX(idx) {
    const safeIdx = Math.max(0, Math.min(navBtns.length - 1, idx));
    const navRect = navEl.getBoundingClientRect();
    const btnRect = navBtns[safeIdx].getBoundingClientRect();
    if (!navRect.width || !btnRect.width) return 0;
    return btnRect.left + btnRect.width / 2 - navRect.left;
  }

  function renderGeometry(cx) {
    if (navW <= 0) return;
    const { barD, glowD } = buildNotchPath(navW, navH, cx);
    barPathEl.setAttribute("d", barD);
    glowPathEl.setAttribute("d", glowD);
    orbEl.style.transform = `translate3d(${cx.toFixed(2)}px, 0, 0)`;
    navEl.classList.add("is-ready");
  }

  function springStep() {
    const stiffness = 0.24;
    const damping = 0.76;
    const force = (targetCx - currentCx) * stiffness;
    velocity = (velocity + force) * damping;
    currentCx += velocity;

    if (Math.abs(targetCx - currentCx) < 0.2 && Math.abs(velocity) < 0.2) {
      currentCx = targetCx;
      velocity = 0;
      renderGeometry(currentCx);
      rafId = 0;
      return;
    }
    renderGeometry(currentCx);
    rafId = requestAnimationFrame(springStep);
  }

  function setOrbIcon(idx, animate = true) {
    const safeIdx = Math.max(0, Math.min(TABS.length - 1, idx));
    if (safeIdx === lastOrbIdx && !animate) return;
    lastOrbIdx = safeIdx;
    orbIconWrap.innerHTML = TABS[safeIdx].svg(22, 2.2);
    if (animate && !reducedMotionQuery.matches) {
      orbIconWrap.classList.remove("is-popping");
      void orbIconWrap.offsetWidth;
      orbIconWrap.classList.add("is-popping");
    }
  }

  function syncNavClasses(idx) {
    navBtns.forEach((btn, i) => {
      const isAct = i === idx;
      if (isAct) btn.setAttribute("aria-current", "page");
      else btn.removeAttribute("aria-current");
    });
    navEl.dataset.ekCurvedActive = PRIMARY_ORDER[idx] || "";
    lastNavKey = PRIMARY_ORDER[idx] || "";
  }

  function syncMetrics(immediate = true) {
    navW = navEl.clientWidth;
    navH = navEl.clientHeight || 68;
    if (navW <= 0) return;
    svgEl.setAttribute("viewBox", `0 0 ${navW} ${navH}`);
    const nextCx = getTabCenterX(activeIdx);
    if (nextCx <= 0) return;
    targetCx = nextCx;
    if (immediate || reducedMotionQuery.matches) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      currentCx = targetCx;
      velocity = 0;
      renderGeometry(currentCx);
    } else if (!rafId) {
      rafId = requestAnimationFrame(springStep);
    }
  }

  function moveNotchTo(idx, animateIcon = true) {
    const safeIdx = Math.max(0, Math.min(TABS.length - 1, idx));
    const changed = safeIdx !== activeIdx;
    activeIdx = safeIdx;
    syncNavClasses(activeIdx);
    setOrbIcon(activeIdx, animateIcon && changed);
    if (navEl.clientWidth <= 0) return;
    const immediate = !navEl.classList.contains("is-ready") || reducedMotionQuery.matches;
    syncMetrics(immediate);
  }

  function clearSwapClasses() {
    if (swapTimer) {
      clearTimeout(swapTimer);
      swapTimer = 0;
    }
    document.querySelectorAll(".view").forEach(v => v.classList.remove(...SWAP_CLASSES));
  }

  function runDirectionalSwap(prevId, nextId) {
    clearSwapClasses();
    const oldIdx = PRIMARY_ORDER.indexOf(prevId);
    const newIdx = PRIMARY_ORDER.indexOf(nextId);
    if (oldIdx < 0 || newIdx < 0 || oldIdx === newIdx || reducedMotionQuery.matches) {
      return;
    }
    const outEl = document.getElementById(prevId);
    const inEl = document.getElementById(nextId);
    if (!outEl || !inEl) return;

    const goingRight = newIdx > oldIdx;
    // Force clean restart for rapid consecutive taps
    void inEl.offsetWidth;
    outEl.classList.add(goingRight ? "ek-page-exit-left" : "ek-page-exit-right");
    inEl.classList.add(goingRight ? "ek-page-enter-right" : "ek-page-enter-left");

    swapTimer = window.setTimeout(() => {
      clearSwapClasses();
    }, SWAP_MS);
  }

  function handleDomChange() {
    const activeViewEl = document.querySelector(".view.active");
    const nextView = activeViewEl?.id || currentView;
    const activeBtn = navEl.querySelector(".nav-item.active");
    const activeBtnIdx = navBtns.indexOf(activeBtn);

    if (nextView !== currentView) {
      const prevView = currentView;
      currentView = nextView;
      const targetIdx = activeBtnIdx >= 0 ? activeBtnIdx : resolveIndexForView(nextView);
      moveNotchTo(targetIdx, true);
      runDirectionalSwap(prevView, nextView);
      return;
    }

    if (activeBtnIdx >= 0 && PRIMARY_ORDER[activeBtnIdx] !== lastNavKey) {
      moveNotchTo(activeBtnIdx, true);
    }
  }

  const observer = new MutationObserver(handleDomChange);
  observer.observe(document.body, {
    subtree: true,
    attributes: true,
    attributeFilter: ["class"]
  });

  if (typeof ResizeObserver === "function") {
    const ro = new ResizeObserver(() => syncMetrics(true));
    ro.observe(navEl);
  }

  window.addEventListener("resize", () => syncMetrics(true), { passive: true });
  window.addEventListener("orientationchange", () => syncMetrics(true), { passive: true });
  window.addEventListener("taskora-auth-unlocked", () => {
    clearSwapClasses();
    currentView = document.querySelector(".view.active")?.id || "dashboardView";
    activeIdx = resolveIndexForView(currentView);
    syncNavClasses(activeIdx);
    setOrbIcon(activeIdx, false);
    requestAnimationFrame(() => syncMetrics(true));
  });

  /* Horizontal Touch / Pointer Swipe Engine (preserves vertical scrolling) */
  function isOverlayOpen() {
    return !!document.querySelector(
      "#ekNotesCanvas.ek-notes-portal:not([hidden])," +
      "#ekCalcWorkspace.ek-calc-portal.open," +
      "#alarmModal.ek-watch-portal:not([hidden])," +
      "#timerModal.ek-watch-portal:not([hidden])," +
      "#timerComplete.ek-watch-portal:not([hidden])," +
      "#alarmRinging.ek-watch-portal:not([hidden])," +
      "#anuHistoryDrawer.open," +
      ".comm-room-overlay.open," +
      ".comm-modal-backdrop.open," +
      "#sessionForm:not([hidden])," +
      ".modal.open,.sheet.open,.bottom-sheet.open,[role='dialog'].open"
    );
  }

  function hasHorizontalScrollAncestor(target) {
    let el = target;
    while (el && el !== stageEl) {
      if (el.nodeType === 1) {
        if (el.scrollWidth > el.clientWidth + 2) {
          const ox = window.getComputedStyle(el).overflowX;
          if (ox === "auto" || ox === "scroll") return true;
        }
      }
      el = el.parentElement;
    }
    return false;
  }

  let startX = 0;
  let startY = 0;
  let startTime = 0;
  let tracking = false;
  let suppressClickUntil = 0;

  stageEl.addEventListener(
    "click",
    e => {
      if (Date.now() < suppressClickUntil) {
        e.preventDefault();
        e.stopImmediatePropagation();
      }
    },
    true
  );

  function canStartSwipe(clientX, target) {
    if (document.body.classList.contains("auth-locked")) return false;
    if (PRIMARY_ORDER.indexOf(currentView) < 0) return false;
    if (isOverlayOpen()) return false;
    // Preserve Android/iOS system back-edge gestures
    if (clientX < 18 || clientX > window.innerWidth - 18) return false;
    if (!target || typeof target.closest !== "function") return false;
    if (
      target.closest(
        "input,textarea,select,label,[contenteditable='true'],[role='slider']," +
        ".ek-roller,.ek-roller-col,.no-swipe,canvas,iframe"
      )
    ) {
      return false;
    }
    if (hasHorizontalScrollAncestor(target)) return false;
    return true;
  }

  function finishSwipe(clientX, clientY) {
    if (!tracking) return;
    tracking = false;
    if (Date.now() - startTime > 700) return;
    if (document.body.classList.contains("auth-locked")) return;
    if (PRIMARY_ORDER.indexOf(currentView) < 0 || isOverlayOpen()) return;

    const dx = clientX - startX;
    const dy = clientY - startY;
    if (Math.abs(dx) > 44 && Math.abs(dx) > Math.abs(dy) * 1.25) {
      const curIdx = PRIMARY_ORDER.indexOf(currentView);
      const nextIdx = dx < 0 ? curIdx + 1 : curIdx - 1;
      if (nextIdx >= 0 && nextIdx < navBtns.length) {
        suppressClickUntil = Date.now() + 260;
        navBtns[nextIdx].click();
      }
    }
  }

  stageEl.addEventListener(
    "touchstart",
    e => {
      if (e.touches.length !== 1) {
        tracking = false;
        return;
      }
      const t = e.touches[0];
      if (!canStartSwipe(t.clientX, e.target)) return;
      startX = t.clientX;
      startY = t.clientY;
      startTime = Date.now();
      tracking = true;
    },
    { passive: true }
  );

  stageEl.addEventListener(
    "touchend",
    e => {
      if (!tracking || !e.changedTouches.length) return;
      const t = e.changedTouches[0];
      finishSwipe(t.clientX, t.clientY);
    },
    { passive: true }
  );

  stageEl.addEventListener(
    "touchcancel",
    () => {
      tracking = false;
    },
    { passive: true }
  );

  stageEl.addEventListener(
    "pointerdown",
    e => {
      if (!e.isPrimary || e.pointerType === "touch") return;
      if (e.pointerType === "mouse" && e.button !== 0) return;
      if (!canStartSwipe(e.clientX, e.target)) return;
      startX = e.clientX;
      startY = e.clientY;
      startTime = Date.now();
      tracking = true;
    },
    { passive: true }
  );

  stageEl.addEventListener(
    "pointerup",
    e => {
      if (e.pointerType === "touch") return;
      finishSwipe(e.clientX, e.clientY);
    },
    { passive: true }
  );

  stageEl.addEventListener("pointercancel", e => {
    if (e.pointerType === "touch") return;
    tracking = false;
  });

  // Initial sync
  syncNavClasses(activeIdx);
  setOrbIcon(activeIdx, false);
  requestAnimationFrame(() => syncMetrics(true));
})();
