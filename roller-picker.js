/* ============================================================================
   EKAVRIT — Unified Reusable Roller Time Picker (window.EkavritRoller)
   Scroll-snap vertical wheels (touch swipe, mouse wheel, tap-to-snap) +
   1-tap quick chips for Watch Alarm, Watch Custom Timer, and Timetable.
   ============================================================================ */
(() => {
  "use strict";

  const ITEM_H = 44;
  const pad2 = (n) => String(Math.max(0, Math.floor(Number(n) || 0))).padStart(2, "0");
  const clamp = (v, min, max) => Math.max(min, Math.min(max, Number.isNaN(v) ? min : v));

  const HOURS_12 = Array.from({ length: 12 }, (_, i) => ({ value: i + 1, label: pad2(i + 1) }));
  const HOURS_24 = Array.from({ length: 24 }, (_, i) => ({ value: i, label: pad2(i) }));
  const MINS_60 = Array.from({ length: 60 }, (_, i) => ({ value: i, label: pad2(i) }));
  const AMPM_OPT = [
    { value: "AM", label: "AM" },
    { value: "PM", label: "PM" }
  ];

  const CLOCK_CHIPS = [0, 15, 25, 30, 45];
  const DURATION_CHIPS = [
    { sec: 300, label: "5m" },
    { sec: 900, label: "15m" },
    { sec: 1500, label: "25m" },
    { sec: 2700, label: "45m" },
    { sec: 3600, label: "1h" }
  ];

  function splitTime24(time24) {
    const [rawH, rawM] = String(time24 || "07:00").split(":").map(Number);
    const h24 = Number.isFinite(rawH) ? clamp(rawH, 0, 23) : 7;
    const min = Number.isFinite(rawM) ? clamp(rawM, 0, 59) : 0;
    const period = h24 >= 12 ? "PM" : "AM";
    const hour12 = h24 % 12 || 12;
    return { hour12, min, period };
  }

  function toTime24(hour12, min, period) {
    let h = clamp(hour12, 1, 12);
    if (period === "AM") h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
    return `${pad2(h)}:${pad2(clamp(min, 0, 59))}`;
  }

  function fmt12Natural(time24) {
    const { hour12, min, period } = splitTime24(time24);
    return `${hour12}:${pad2(min)} ${period}`;
  }

  function fmt12Padded(hour12, min, period) {
    return `${pad2(hour12)}:${pad2(min)} ${period}`;
  }

  function createWheel(el, items, initialIndex, onChange, isAmPm = false) {
    let currentIndex = clamp(initialIndex, 0, items.length - 1);
    let targetIndex = currentIndex;
    let isProgrammatic = false;
    let progTimer = null;
    let settleTimer = null;

    el.innerHTML = items.map((item, idx) =>
      `<div class="ek-roller-item${isAmPm ? " is-ampm" : ""}${idx === currentIndex ? " is-selected" : ""}" data-idx="${idx}" role="option" aria-selected="${idx === currentIndex}">${item.label}</div>`
    ).join("");

    const itemEls = Array.from(el.querySelectorAll(".ek-roller-item"));

    function highlight(idx) {
      itemEls.forEach((node, i) => {
        const selected = i === idx;
        node.classList.toggle("is-selected", selected);
        node.setAttribute("aria-selected", String(selected));
      });
    }

    function releaseProgrammatic() {
      isProgrammatic = false;
      clearTimeout(progTimer);
    }

    function setIndex(idx, smooth = false, emit = false) {
      const clamped = clamp(idx, 0, items.length - 1);
      currentIndex = clamped;
      targetIndex = clamped;
      highlight(clamped);
      isProgrammatic = true;
      clearTimeout(progTimer);
      el.scrollTo({ top: clamped * ITEM_H, behavior: smooth ? "smooth" : "auto" });
      progTimer = setTimeout(releaseProgrammatic, smooth ? 750 : 60);
      if (emit && onChange) onChange(items[clamped].value, clamped);
    }

    // Immediate user gesture always reclaims control from programmatic scrolling
    ["pointerdown", "touchstart", "wheel"].forEach((evt) => {
      el.addEventListener(evt, releaseProgrammatic, { passive: true });
    });

    itemEls.forEach((node, idx) => {
      node.addEventListener("click", () => setIndex(idx, true, true));
    });

    el.addEventListener("scroll", () => {
      if (isProgrammatic) {
        if (Math.abs(el.scrollTop - targetIndex * ITEM_H) <= 2) {
          releaseProgrammatic();
        } else {
          clearTimeout(progTimer);
          progTimer = setTimeout(releaseProgrammatic, 220);
        }
        return;
      }
      const idx = clamp(Math.round(el.scrollTop / ITEM_H), 0, items.length - 1);
      if (idx !== currentIndex) {
        currentIndex = idx;
        highlight(idx);
        if (onChange) onChange(items[idx].value, idx);
      }
      clearTimeout(settleTimer);
      settleTimer = setTimeout(() => {
        const finalIdx = clamp(Math.round(el.scrollTop / ITEM_H), 0, items.length - 1);
        if (finalIdx !== currentIndex) {
          currentIndex = finalIdx;
          highlight(finalIdx);
          if (onChange) onChange(items[finalIdx].value, finalIdx);
        }
      }, 90);
    }, { passive: true });

    // Initial jump (works once container is visible; resync() re-applies on modal open)
    el.scrollTop = currentIndex * ITEM_H;

    return {
      setValue(val, smooth = false) {
        const idx = items.findIndex((it) => it.value === val);
        if (idx !== -1) setIndex(idx, smooth, false);
      },
      getValue() {
        return items[currentIndex].value;
      },
      resyncScroll() {
        isProgrammatic = true;
        clearTimeout(progTimer);
        el.scrollTop = currentIndex * ITEM_H;
        highlight(currentIndex);
        progTimer = setTimeout(() => { isProgrammatic = false; }, 50);
      }
    };
  }

  function createClockRoller(container, options = {}) {
    if (!container) return null;
    const state = {
      hour12: clamp(options.hour12 ?? 7, 1, 12),
      min: clamp(options.min ?? 0, 0, 59),
      period: options.period === "PM" ? "PM" : "AM"
    };
    const showHeader = options.showHeader !== false;
    const caption = options.caption || "Select Time";
    const onChange = typeof options.onChange === "function" ? options.onChange : null;

    container.innerHTML = `
      <div class="ek-roller-card">
        ${showHeader ? `
          <div class="ek-roller-top">
            <span class="ek-roller-caption">${caption}</span>
            <span class="ek-roller-pill" data-rk-readout>${fmt12Padded(state.hour12, state.min, state.period)}</span>
          </div>
        ` : ""}
        <div class="ek-roller-labels" aria-hidden="true">
          <span>Hour</span><span></span><span>Min</span><span>AM/PM</span>
        </div>
        <div class="ek-roller-stage">
          <div class="ek-roller-band" aria-hidden="true"></div>
          <div class="ek-roller-wheel" data-rk-h role="listbox" aria-label="Hour"></div>
          <div class="ek-roller-colon" aria-hidden="true">:</div>
          <div class="ek-roller-wheel" data-rk-m role="listbox" aria-label="Minute"></div>
          <div class="ek-roller-wheel" data-rk-p role="listbox" aria-label="AM or PM"></div>
        </div>
        <div class="ek-roller-chips" role="group" aria-label="Quick minutes">
          ${CLOCK_CHIPS.map((m) => `<button type="button" class="ek-roller-chip" data-rk-min="${m}">:${pad2(m)}</button>`).join("")}
        </div>
      </div>
    `;

    const readoutEl = container.querySelector("[data-rk-readout]");
    const chipBtns = Array.from(container.querySelectorAll("[data-rk-min]"));

    function getValue() {
      return {
        hour12: state.hour12,
        min: state.min,
        period: state.period,
        time24: toTime24(state.hour12, state.min, state.period)
      };
    }

    function syncUI(emit = false) {
      if (readoutEl) readoutEl.textContent = fmt12Padded(state.hour12, state.min, state.period);
      chipBtns.forEach((b) => {
        const active = Number(b.dataset.rkMin) === state.min;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (emit && onChange) onChange(getValue());
    }

    const wH = createWheel(container.querySelector("[data-rk-h]"), HOURS_12, state.hour12 - 1, (v) => {
      state.hour12 = v;
      syncUI(true);
    });
    const wM = createWheel(container.querySelector("[data-rk-m]"), MINS_60, state.min, (v) => {
      state.min = v;
      syncUI(true);
    });
    const wP = createWheel(container.querySelector("[data-rk-p]"), AMPM_OPT, state.period === "PM" ? 1 : 0, (v) => {
      state.period = v;
      syncUI(true);
    }, true);

    chipBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        state.min = Number(btn.dataset.rkMin);
        wM.setValue(state.min, true);
        syncUI(true);
      });
    });

    syncUI(false);

    return {
      getValue,
      setValue(next, smooth = false, emit = false) {
        if (!next) return;
        state.hour12 = clamp(Number(next.hour12) || 12, 1, 12);
        state.min = clamp(Number(next.min) || 0, 0, 59);
        state.period = next.period === "PM" ? "PM" : "AM";
        wH.setValue(state.hour12, smooth);
        wM.setValue(state.min, smooth);
        wP.setValue(state.period, smooth);
        syncUI(emit);
      },
      setTime24(time24, smooth = false, emit = false) {
        this.setValue(splitTime24(time24), smooth, emit);
      },
      resync() {
        wH.resyncScroll();
        wM.resyncScroll();
        wP.resyncScroll();
        syncUI(false);
      }
    };
  }

  function createDurationRoller(container, options = {}) {
    if (!container) return null;
    const state = {
      h: clamp(options.h ?? 0, 0, 23),
      m: clamp(options.m ?? 25, 0, 59),
      s: clamp(options.s ?? 0, 0, 59)
    };
    const showHeader = options.showHeader !== false;
    const caption = options.caption || "Set Duration";
    const onChange = typeof options.onChange === "function" ? options.onChange : null;

    container.innerHTML = `
      <div class="ek-roller-card">
        ${showHeader ? `
          <div class="ek-roller-top">
            <span class="ek-roller-caption">${caption}</span>
            <span class="ek-roller-pill" data-rk-readout>${pad2(state.h)}:${pad2(state.m)}:${pad2(state.s)}</span>
          </div>
        ` : ""}
        <div class="ek-roller-labels is-duration" aria-hidden="true">
          <span>Hr</span><span></span><span>Min</span><span></span><span>Sec</span>
        </div>
        <div class="ek-roller-stage is-duration">
          <div class="ek-roller-band" aria-hidden="true"></div>
          <div class="ek-roller-wheel" data-rk-h role="listbox" aria-label="Hours"></div>
          <div class="ek-roller-colon" aria-hidden="true">:</div>
          <div class="ek-roller-wheel" data-rk-m role="listbox" aria-label="Minutes"></div>
          <div class="ek-roller-colon" aria-hidden="true">:</div>
          <div class="ek-roller-wheel" data-rk-s role="listbox" aria-label="Seconds"></div>
        </div>
        <div class="ek-roller-chips" role="group" aria-label="Quick durations">
          ${DURATION_CHIPS.map((c) => `<button type="button" class="ek-roller-chip" data-rk-sec="${c.sec}">${c.label}</button>`).join("")}
        </div>
      </div>
    `;

    const readoutEl = container.querySelector("[data-rk-readout]");
    const chipBtns = Array.from(container.querySelectorAll("[data-rk-sec]"));

    function getValue() {
      return {
        h: state.h,
        m: state.m,
        s: state.s,
        totalSec: state.h * 3600 + state.m * 60 + state.s
      };
    }

    function syncUI(emit = false) {
      const totalSec = state.h * 3600 + state.m * 60 + state.s;
      if (readoutEl) readoutEl.textContent = `${pad2(state.h)}:${pad2(state.m)}:${pad2(state.s)}`;
      chipBtns.forEach((b) => {
        const active = Number(b.dataset.rkSec) === totalSec;
        b.classList.toggle("active", active);
        b.setAttribute("aria-pressed", String(active));
      });
      if (emit && onChange) onChange(getValue());
    }

    const wH = createWheel(container.querySelector("[data-rk-h]"), HOURS_24, state.h, (v) => {
      state.h = v;
      syncUI(true);
    });
    const wM = createWheel(container.querySelector("[data-rk-m]"), MINS_60, state.m, (v) => {
      state.m = v;
      syncUI(true);
    });
    const wS = createWheel(container.querySelector("[data-rk-s]"), MINS_60, state.s, (v) => {
      state.s = v;
      syncUI(true);
    });

    chipBtns.forEach((btn) => {
      btn.addEventListener("click", () => {
        const sec = Number(btn.dataset.rkSec);
        state.h = Math.floor(sec / 3600);
        state.m = Math.floor((sec % 3600) / 60);
        state.s = sec % 60;
        wH.setValue(state.h, true);
        wM.setValue(state.m, true);
        wS.setValue(state.s, true);
        syncUI(true);
      });
    });

    syncUI(false);

    return {
      getValue,
      setSeconds(totalSec, smooth = false, emit = false) {
        const clamped = clamp(Math.floor(Number(totalSec) || 0), 0, 23 * 3600 + 59 * 60 + 59);
        state.h = Math.floor(clamped / 3600);
        state.m = Math.floor((clamped % 3600) / 60);
        state.s = clamped % 60;
        wH.setValue(state.h, smooth);
        wM.setValue(state.m, smooth);
        wS.setValue(state.s, smooth);
        syncUI(emit);
      },
      resync() {
        wH.resyncScroll();
        wM.resyncScroll();
        wS.resyncScroll();
        syncUI(false);
      }
    };
  }

  window.EkavritRoller = {
    createClockRoller,
    createDurationRoller,
    splitTime24,
    toTime24,
    fmt12Natural
  };
})();
