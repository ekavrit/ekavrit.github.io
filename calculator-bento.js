/* ============================================================================
   EKAVRIT — Calculator ("Bento Hub" Glass SaaS — Basic First)
   Native in-DOM scoped view inside #calculatorView + root portal workspace
   (#ekCalcWorkspace) with safe recursive-descent math parser (no eval/Function).
   Preserves existing routes, Home navigation, and localStorage persistence.
   ============================================================================ */
(() => {
  "use strict";

  const RECENT_KEY = "ekavrit_calc_recent_v1";
  const STATE_KEY = "ekavrit_calc_state_v1";
  const LEGACY_DATES_KEY = "taskora.calc.dates";
  const LEGACY_HISTORY_KEY = "taskora.calc.history";

  const TOOL_META = {
    basic: { title: "Basic", badge: "Everyday" },
    scientific: { title: "Scientific", badge: "Trig & Log" },
    cgpa: { title: "CGPA & Marks", badge: "CBSE / Board" },
    percentage: { title: "Percentage", badge: "Quick %" },
    unit: { title: "Unit Converter", badge: "Convert" },
    dates: { title: "Age & Dates", badge: "Countdown" }
  };

  const DEFAULT_RECENT = [
    { id: "basic", name: "Basic", meta: "128 + 72 = 200" },
    { id: "scientific", name: "Scientific", meta: "sin(30°) = 0.5" }
  ];

  const DEFAULT_BASIC_HISTORY = [
    "128 + 72 = 200",
    "45 × 12 = 540",
    "850 ÷ 5 = 170"
  ];

  const UNITS = {
    length: { m: 1, km: 1000, cm: 0.01, mm: 0.001, mi: 1609.344, ft: 0.3048, in: 0.0254 },
    weight: { kg: 1, g: 0.001, mg: 0.000001, lb: 0.45359237, oz: 0.028349523125 },
    temp: { "°C": 1, "°F": 2, K: 3 },
    area: { "m²": 1, "km²": 1e6, "ft²": 0.09290304, acre: 4046.8564224, hectare: 10000 }
  };

  const SVG_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
  const SVG_ARROW_NE = '<svg class="cb-corner-arrow" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';
  const SVG_CALC = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="4" y="2" width="16" height="20" rx="3"/><line x1="8" y1="6" x2="16" y2="6"/><line x1="8" y1="11" x2="8.01" y2="11"/><line x1="12" y1="11" x2="12.01" y2="11"/><line x1="16" y1="11" x2="16.01" y2="11"/><line x1="8" y1="15" x2="8.01" y2="15"/><line x1="12" y1="15" x2="12.01" y2="15"/><line x1="16" y1="15" x2="16.01" y2="15"/></svg>';
  const SVG_CAP = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 10v6M2 10l10-5 10 5-10 5z"/><path d="M6 12v5c3 3 9 3 12 0v-5"/></svg>';
  const SVG_PCT = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="5" x2="5" y2="19"/><circle cx="6.5" cy="6.5" r="2.5"/><circle cx="17.5" cy="17.5" r="2.5"/></svg>';
  const SVG_SWAP = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m17 2 4 4-4 4"/><path d="M3 6h18"/><path d="m7 22-4-4 4-4"/><path d="M21 18H3"/></svg>';
  const SVG_CAL = '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>';

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch {
      return fallback;
    }
  }

  function writeJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
  }

  function formatNum(n, maxDecimals = 8) {
    if (!Number.isFinite(n)) return "Error";
    const factor = Math.pow(10, maxDecimals);
    const cleaned = Math.abs(n) < 1e-12 ? 0 : Math.round(n * factor) / factor;
    if (cleaned === 0) return "0";
    if (Math.abs(cleaned) >= 1e14 || (Math.abs(cleaned) > 0 && Math.abs(cleaned) < 1e-8)) {
      return cleaned.toExponential(6).replace(/\.?0+e/, "e");
    }
    return String(cleaned);
  }

  function factorial(n) {
    if (!Number.isInteger(n) || n < 0 || n > 170) return NaN;
    let res = 1;
    for (let i = 2; i <= n; i++) res *= i;
    return res;
  }

  /* Safe recursive-descent math parser (supports +, -, *, /, ^, %, !, parens,
     sin, cos, tan, log, ln, sqrt, π, e, implicit multiplication, DEG/RAD). */
  function evalMath(raw, isDeg = true) {
    const input = String(raw || "")
      .replace(/×/g, "*")
      .replace(/÷/g, "/")
      .replace(/−/g, "-")
      .replace(/\s+/g, "");
    if (!input) return "0";

    const tokens = [];
    let i = 0;
    while (i < input.length) {
      const ch = input[i];
      if ((ch >= "0" && ch <= "9") || ch === ".") {
        let j = i;
        let seenDot = false;
        while (j < input.length) {
          const c = input[j];
          if (c >= "0" && c <= "9") j++;
          else if (c === "." && !seenDot) { seenDot = true; j++; }
          else break;
        }
        const numStr = input.slice(i, j);
        if (numStr === ".") return "Error";
        tokens.push({ t: "num", v: parseFloat(numStr) });
        i = j;
      } else if (ch === "π") {
        tokens.push({ t: "num", v: Math.PI });
        i++;
      } else if (ch === "√") {
        tokens.push({ t: "fn", v: "sqrt" });
        i++;
      } else if ((ch >= "a" && ch <= "z") || (ch >= "A" && ch <= "Z")) {
        let j = i;
        while (j < input.length && /[a-zA-Z]/.test(input[j])) j++;
        const word = input.slice(i, j).toLowerCase();
        if (word === "e") tokens.push({ t: "num", v: Math.E });
        else if (word === "pi") tokens.push({ t: "num", v: Math.PI });
        else if (["sin", "cos", "tan", "log", "ln", "sqrt"].includes(word)) tokens.push({ t: "fn", v: word });
        else return "Error";
        i = j;
      } else if ("+-*/^()%!".includes(ch)) {
        tokens.push({ t: "op", v: ch });
        i++;
      } else {
        return "Error";
      }
    }

    // Insert implicit multiplication tokens (e.g. 2π, 2(3), )(, 3sin(30), 2!3)
    const expanded = [];
    for (let k = 0; k < tokens.length; k++) {
      const cur = tokens[k];
      if (k > 0) {
        const prev = tokens[k - 1];
        const prevEndsVal = prev.t === "num" || (prev.t === "op" && (prev.v === ")" || prev.v === "!" || prev.v === "%"));
        const curStartsVal = cur.t === "num" || cur.t === "fn" || (cur.t === "op" && cur.v === "(");
        if (prevEndsVal && curStartsVal) expanded.push({ t: "op", v: "*" });
      }
      expanded.push(cur);
    }

    // Auto-close unmatched opening parentheses so live preview feels smooth
    let opens = 0;
    for (const tok of expanded) {
      if (tok.t === "op" && tok.v === "(") opens++;
      else if (tok.t === "op" && tok.v === ")") opens = Math.max(0, opens - 1);
    }
    while (opens > 0) {
      expanded.push({ t: "op", v: ")" });
      opens--;
    }

    let pos = 0;
    const peek = () => expanded[pos];
    const eat = () => expanded[pos++];

    function parseExpr() {
      let left = parseTerm();
      while (peek()?.t === "op" && (peek().v === "+" || peek().v === "-")) {
        const op = eat().v;
        const right = parseTerm();
        left = op === "+" ? left + right : left - right;
      }
      return left;
    }

    function parseTerm() {
      let left = parsePower();
      while (peek()?.t === "op" && (peek().v === "*" || peek().v === "/")) {
        const op = eat().v;
        const right = parsePower();
        if (op === "/" && right === 0) return NaN;
        left = op === "*" ? left * right : left / right;
      }
      return left;
    }

    function parsePower() {
      let base = parseUnary();
      if (peek()?.t === "op" && peek().v === "^") {
        eat();
        const exp = parsePower();
        base = Math.pow(base, exp);
      }
      return base;
    }

    function parseUnary() {
      if (peek()?.t === "op" && peek().v === "+") {
        eat();
        return parseUnary();
      }
      if (peek()?.t === "op" && peek().v === "-") {
        eat();
        return -parseUnary();
      }
      return parsePostfix();
    }

    function parsePostfix() {
      let val = parsePrimary();
      while (peek()?.t === "op" && (peek().v === "!" || peek().v === "%")) {
        const op = eat().v;
        val = op === "!" ? factorial(val) : val / 100;
      }
      return val;
    }

    function parsePrimary() {
      const tok = peek();
      if (!tok) return NaN;
      if (tok.t === "num") {
        eat();
        return tok.v;
      }
      if (tok.t === "fn") {
        const fn = eat().v;
        let arg;
        if (peek()?.t === "op" && peek().v === "(") {
          eat();
          arg = parseExpr();
          if (peek()?.t === "op" && peek().v === ")") eat();
        } else {
          arg = parseUnary();
        }
        const rad = isDeg ? (arg * Math.PI) / 180 : arg;
        if (fn === "sin") return Math.sin(rad);
        if (fn === "cos") return Math.cos(rad);
        if (fn === "tan") {
          const c = Math.cos(rad);
          return Math.abs(c) < 1e-12 ? NaN : Math.sin(rad) / c;
        }
        if (fn === "log") return Math.log10(arg);
        if (fn === "ln") return Math.log(arg);
        if (fn === "sqrt") return Math.sqrt(arg);
        return NaN;
      }
      if (tok.t === "op" && tok.v === "(") {
        eat();
        const val = parseExpr();
        if (peek()?.t === "op" && peek().v === ")") eat();
        return val;
      }
      return NaN;
    }

    const result = parseExpr();
    if (pos !== expanded.length || !Number.isFinite(result)) return "Error";
    return formatNum(result);
  }

  function convertUnit(val, from, to, cat) {
    const n = parseFloat(val);
    if (!Number.isFinite(n)) return 0;
    if (cat !== "temp") return (n * UNITS[cat][from]) / UNITS[cat][to];
    const c = from === "°C" ? n : (from === "°F" ? ((n - 32) * 5) / 9 : n - 273.15);
    return to === "°C" ? c : (to === "°F" ? (c * 9) / 5 + 32 : c + 273.15);
  }

  function loadInitialState() {
    const saved = readJSON(STATE_KEY, {}) || {};
    const legacyDates = readJSON(LEGACY_DATES_KEY, {}) || {};
    const legacyHist = readJSON(LEGACY_HISTORY_KEY, {}) || {};
    const legacyBasic = Array.isArray(legacyHist.basic)
      ? legacyHist.basic.slice(0, 3).map((item) => (typeof item === "string" ? item : `${item.label} = ${item.value}`))
      : [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const savedExamDate = saved.dates?.examDate || legacyDates.evDate || "2027-02-15";
    const parsedExam = new Date(savedExamDate + "T00:00:00");
    const defaultExamDate = (!isNaN(parsedExam.getTime()) && parsedExam >= today) ? savedExamDate : "2027-02-15";

    return {
      activeTool: null,
      basic: {
        expr: "",
        result: "0",
        history: Array.isArray(saved.basicHistory) && saved.basicHistory.length
          ? saved.basicHistory.slice(0, 5)
          : (legacyBasic.length ? legacyBasic : DEFAULT_BASIC_HISTORY.slice())
      },
      sci: { expr: "sin(30)", result: "0.5", deg: saved.sciDeg !== false },
      pct: {
        mode: saved.pct?.mode || "of",
        x: saved.pct?.x ?? "15",
        y: saved.pct?.y ?? "800",
        price: saved.pct?.price ?? "1200",
        disc: saved.pct?.disc ?? "20",
        from: saved.pct?.from ?? "400",
        to: saved.pct?.to ?? "460"
      },
      cgpa: {
        mode: saved.cgpa?.mode || "c2p",
        cgpa: saved.cgpa?.cgpa ?? "9.2",
        mult: Number(saved.cgpa?.mult) === 10 ? 10 : 9.5,
        obt: saved.cgpa?.obt ?? "462",
        tot: saved.cgpa?.tot ?? "500"
      },
      unit: {
        cat: UNITS[saved.unit?.cat] ? saved.unit.cat : "length",
        val: saved.unit?.val ?? "100",
        from: saved.unit?.from || "cm",
        to: saved.unit?.to || "m"
      },
      dates: {
        mode: saved.dates?.mode === "age" ? "age" : "exam",
        dob: saved.dates?.dob || legacyDates.dob || "2009-08-15",
        examName: saved.dates?.examName || legacyDates.evName || "Board Exams 2027",
        examDate: defaultExamDate
      }
    };
  }

  function loadRecent() {
    const raw = readJSON(RECENT_KEY, null);
    if (Array.isArray(raw) && raw.length) {
      const valid = raw.filter((r) => r && TOOL_META[r.id]);
      if (valid.length) return valid.slice(0, 5);
    }
    return DEFAULT_RECENT.map((r) => ({ ...r }));
  }

  const state = loadInitialState();
  let recent = loadRecent();

  function persistState() {
    writeJSON(STATE_KEY, {
      basicHistory: state.basic.history.slice(0, 5),
      sciDeg: state.sci.deg,
      pct: state.pct,
      cgpa: state.cgpa,
      unit: state.unit,
      dates: state.dates
    });
    // Mirror dates into existing calculator-tool.html key so data stays shared
    const oldDates = readJSON(LEGACY_DATES_KEY, {}) || {};
    writeJSON(LEGACY_DATES_KEY, {
      ...oldDates,
      evName: state.dates.examName,
      evDate: state.dates.examDate,
      dob: state.dates.dob
    });
  }

  function getDaysToExam() {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const target = new Date(state.dates.examDate + "T00:00:00");
    if (isNaN(target.getTime())) return 0;
    return Math.max(0, Math.ceil((target - today) / (1000 * 60 * 60 * 24)));
  }

  let toastEl = null;
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) return;
    const msgEl = toastEl.querySelector(".cb-toast-msg");
    if (msgEl) msgEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  let recentStripEl = null;
  let basicLiveBadgeEl = null;
  let hubExamPillEl = null;
  let wsEl = null;
  let wsTitleEl = null;
  let wsBadgeEl = null;
  let wsBodyEl = null;

  function renderRecentStrip() {
    if (!recentStripEl) return;
    recentStripEl.innerHTML = recent.map((r) => `
      <button type="button" class="cb-recent-pill" data-tool="${esc(r.id)}">
        <span class="cb-recent-dot" aria-hidden="true"></span>
        <span>${esc(r.name)}</span>
        <span class="cb-recent-meta">• ${esc(r.meta)}</span>
      </button>
    `).join("");

    recentStripEl.querySelectorAll(".cb-recent-pill").forEach((btn) => {
      btn.addEventListener("click", () => openWorkspace(btn.dataset.tool));
    });

    if (basicLiveBadgeEl) {
      basicLiveBadgeEl.textContent = state.basic.history[0] || "128 + 72 = 200";
    }
    if (hubExamPillEl) {
      hubExamPillEl.textContent = `${getDaysToExam()}d left`;
    }
  }

  function recordRecent(toolId, metaText) {
    const meta = TOOL_META[toolId];
    if (!meta) return;
    recent = recent.filter((r) => r.id !== toolId);
    recent.unshift({ id: toolId, name: meta.title, meta: String(metaText || meta.badge) });
    if (recent.length > 5) recent.pop();
    writeJSON(RECENT_KEY, recent);
    renderRecentStrip();
  }

  let debouncedRecentTimer = null;
  function recordRecentSoon(toolId, metaText) {
    clearTimeout(debouncedRecentTimer);
    debouncedRecentTimer = setTimeout(() => recordRecent(toolId, metaText), 380);
  }

  function goHome() {
    const homeBtn = document.querySelector('.nav-item[data-nav="dashboardView"]');
    if (homeBtn) {
      homeBtn.click();
      return;
    }
    document.querySelectorAll(".view").forEach((v) => v.classList.toggle("active", v.id === "dashboardView"));
  }

  function openWorkspace(toolId) {
    if (!wsEl || !TOOL_META[toolId]) return;
    state.activeTool = toolId;
    const meta = TOOL_META[toolId];
    wsTitleEl.textContent = meta.title;
    wsBadgeEl.textContent = meta.badge;

    const existing = recent.find((r) => r.id === toolId);
    recordRecent(toolId, existing ? existing.meta : meta.badge);

    renderTool(toolId);
    wsEl.classList.add("open");
    wsEl.setAttribute("aria-hidden", "false");
    wsBodyEl.scrollTop = 0;
  }

  function closeWorkspace() {
    if (!wsEl) return;
    state.activeTool = null;
    wsEl.classList.remove("open");
    wsEl.setAttribute("aria-hidden", "true");
    renderRecentStrip();
  }

  function handleBasicKey(v) {
    if (v === "AC") {
      state.basic.expr = "";
      state.basic.result = "0";
    } else if (v === "BK") {
      state.basic.expr = state.basic.expr.slice(0, -1);
      state.basic.result = evalMath(state.basic.expr, true);
    } else if (v === "=") {
      if (!state.basic.expr) return;
      const res = evalMath(state.basic.expr, true);
      if (res !== "Error") {
        const line = `${state.basic.expr} = ${res}`;
        state.basic.history = [line, ...state.basic.history.filter((h) => h !== line)].slice(0, 5);
        persistState();
        recordRecent("basic", line);
        state.basic.result = res;
        state.basic.expr = res;
        renderTool("basic");
        return;
      }
      state.basic.result = "Error";
    } else {
      state.basic.expr += v;
      const live = evalMath(state.basic.expr, true);
      if (live !== "Error") state.basic.result = live;
    }
    const bExpr = wsBodyEl?.querySelector("#cbBasicExpr");
    const bRes = wsBodyEl?.querySelector("#cbBasicRes");
    if (bExpr) bExpr.textContent = state.basic.expr || "0";
    if (bRes) bRes.textContent = state.basic.result;
  }

  function handleSciKey(v) {
    if (v === "AC") {
      state.sci.expr = "";
      state.sci.result = "0";
    } else if (v === "BK") {
      state.sci.expr = state.sci.expr.slice(0, -1);
      state.sci.result = evalMath(state.sci.expr, state.sci.deg);
    } else if (v === "=") {
      const res = evalMath(state.sci.expr, state.sci.deg);
      if (res !== "Error") {
        const exprLabel = state.sci.expr;
        recordRecent("scientific", `${exprLabel} = ${res}`);
        state.sci.result = res;
        state.sci.expr = res;
      } else {
        state.sci.result = "Error";
      }
    } else {
      state.sci.expr += v;
      const live = evalMath(state.sci.expr, state.sci.deg);
      if (live !== "Error") state.sci.result = live;
    }
    const sExpr = wsBodyEl?.querySelector("#cbSciExpr");
    const sRes = wsBodyEl?.querySelector("#cbSciRes");
    if (sExpr) sExpr.textContent = state.sci.expr || "0";
    if (sRes) sRes.textContent = state.sci.result;
  }

  function getGrade(pct) {
    if (pct >= 91) return "A1 (Outstanding)";
    if (pct >= 81) return "A2 (Excellent)";
    if (pct >= 71) return "B1 (Very Good)";
    if (pct >= 61) return "B2 (Good)";
    if (pct >= 51) return "C1";
    return "C2";
  }

  function renderTool(toolId) {
    if (!wsBodyEl) return;

    if (toolId === "basic") {
      wsBodyEl.innerHTML = `
        <div class="cb-display-card">
          <div class="cb-disp-top">
            <span class="cb-disp-label">BASIC</span>
            <span class="cb-disp-hint">Keyboard ready</span>
          </div>
          <div class="cb-expr" id="cbBasicExpr">${esc(state.basic.expr || "0")}</div>
          <div class="cb-res" id="cbBasicRes">${esc(state.basic.result)}</div>
        </div>

        <div class="cb-hist-strip" id="cbBasicHist">
          ${state.basic.history.slice(0, 3).map((h) => {
            const parts = h.split("=");
            const left = parts[0] || "";
            const right = (parts[1] || "").trim();
            return `<button type="button" class="cb-hist-chip" data-val="${esc(right)}">${esc(left)}=<strong>${esc(right)}</strong></button>`;
          }).join("")}
        </div>

        <div class="cb-num-keys">
          <button type="button" class="cb-key is-util" data-v="AC">AC</button>
          <button type="button" class="cb-key is-util" data-v="BK">⌫</button>
          <button type="button" class="cb-key is-util" data-v="%">%</button>
          <button type="button" class="cb-key is-op" data-v="÷">÷</button>

          <button type="button" class="cb-key" data-v="7">7</button>
          <button type="button" class="cb-key" data-v="8">8</button>
          <button type="button" class="cb-key" data-v="9">9</button>
          <button type="button" class="cb-key is-op" data-v="×">×</button>

          <button type="button" class="cb-key" data-v="4">4</button>
          <button type="button" class="cb-key" data-v="5">5</button>
          <button type="button" class="cb-key" data-v="6">6</button>
          <button type="button" class="cb-key is-op" data-v="−">−</button>

          <button type="button" class="cb-key" data-v="1">1</button>
          <button type="button" class="cb-key" data-v="2">2</button>
          <button type="button" class="cb-key" data-v="3">3</button>
          <button type="button" class="cb-key is-op" data-v="+">+</button>

          <button type="button" class="cb-key" data-v="00">00</button>
          <button type="button" class="cb-key" data-v="0">0</button>
          <button type="button" class="cb-key" data-v=".">.</button>
          <button type="button" class="cb-key is-eq" data-v="=">=</button>
        </div>
      `;

      wsBodyEl.querySelectorAll(".cb-key").forEach((btn) => {
        btn.addEventListener("click", () => handleBasicKey(btn.dataset.v));
      });
      wsBodyEl.querySelectorAll(".cb-hist-chip").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.basic.expr = btn.dataset.val;
          state.basic.result = btn.dataset.val;
          renderTool("basic");
        });
      });
      return;
    }

    if (toolId === "scientific") {
      wsBodyEl.innerHTML = `
        <div class="cb-display-card">
          <div class="cb-disp-top">
            <button type="button" class="cb-mini-action" id="cbSciDeg">${state.sci.deg ? "DEG" : "RAD"}</button>
            <span class="cb-disp-hint">Scientific</span>
          </div>
          <div class="cb-expr" id="cbSciExpr">${esc(state.sci.expr || "0")}</div>
          <div class="cb-res cb-res-sci" id="cbSciRes">${esc(state.sci.result)}</div>
        </div>

        <div class="cb-sci-keys">
          <button type="button" class="cb-key is-sci" data-v="sin(">sin</button>
          <button type="button" class="cb-key is-sci" data-v="cos(">cos</button>
          <button type="button" class="cb-key is-sci" data-v="tan(">tan</button>
          <button type="button" class="cb-key is-sci" data-v="log(">log</button>
          <button type="button" class="cb-key is-sci" data-v="ln(">ln</button>

          <button type="button" class="cb-key is-sci" data-v="√(">√</button>
          <button type="button" class="cb-key is-sci" data-v="^2">x²</button>
          <button type="button" class="cb-key is-sci" data-v="^">xʸ</button>
          <button type="button" class="cb-key is-sci" data-v="π">π</button>
          <button type="button" class="cb-key is-sci" data-v="e">e</button>

          <button type="button" class="cb-key is-sci" data-v="(">(</button>
          <button type="button" class="cb-key is-sci" data-v=")">)</button>
          <button type="button" class="cb-key is-sci" data-v="!">n!</button>
          <button type="button" class="cb-key is-sci" data-v="%">%</button>
          <button type="button" class="cb-key is-sci" data-v="BK">⌫</button>
        </div>

        <div class="cb-num-keys">
          <button type="button" class="cb-key" data-v="7">7</button>
          <button type="button" class="cb-key" data-v="8">8</button>
          <button type="button" class="cb-key" data-v="9">9</button>
          <button type="button" class="cb-key is-op" data-v="÷">÷</button>

          <button type="button" class="cb-key" data-v="4">4</button>
          <button type="button" class="cb-key" data-v="5">5</button>
          <button type="button" class="cb-key" data-v="6">6</button>
          <button type="button" class="cb-key is-op" data-v="×">×</button>

          <button type="button" class="cb-key" data-v="1">1</button>
          <button type="button" class="cb-key" data-v="2">2</button>
          <button type="button" class="cb-key" data-v="3">3</button>
          <button type="button" class="cb-key is-op" data-v="−">−</button>

          <button type="button" class="cb-key is-util" data-v="AC">AC</button>
          <button type="button" class="cb-key" data-v="0">0</button>
          <button type="button" class="cb-key" data-v=".">.</button>
          <button type="button" class="cb-key is-op" data-v="+">+</button>

          <button type="button" class="cb-key is-eq is-eq-wide" data-v="=">=</button>
        </div>
      `;

      wsBodyEl.querySelector("#cbSciDeg").addEventListener("click", () => {
        state.sci.deg = !state.sci.deg;
        state.sci.result = evalMath(state.sci.expr, state.sci.deg);
        persistState();
        renderTool("scientific");
      });

      wsBodyEl.querySelectorAll(".cb-key").forEach((btn) => {
        btn.addEventListener("click", () => handleSciKey(btn.dataset.v));
      });
      return;
    }

    if (toolId === "percentage") {
      const p = state.pct;
      let formHTML = "";
      if (p.mode === "of") {
        formHTML = `
          <div class="cb-grid-2">
            <div><label class="cb-label" for="cbPctX">Percentage (%)</label><input id="cbPctX" type="number" inputmode="decimal" class="cb-input" data-k="x" value="${esc(p.x)}"></div>
            <div><label class="cb-label" for="cbPctY">Of Number</label><input id="cbPctY" type="number" inputmode="decimal" class="cb-input" data-k="y" value="${esc(p.y)}"></div>
          </div>`;
      } else if (p.mode === "disc") {
        formHTML = `
          <div class="cb-grid-2">
            <div><label class="cb-label" for="cbPctPrice">Original Price (₹)</label><input id="cbPctPrice" type="number" inputmode="decimal" class="cb-input" data-k="price" value="${esc(p.price)}"></div>
            <div><label class="cb-label" for="cbPctDisc">Discount (%)</label><input id="cbPctDisc" type="number" inputmode="decimal" class="cb-input" data-k="disc" value="${esc(p.disc)}"></div>
          </div>`;
      } else {
        formHTML = `
          <div class="cb-grid-2">
            <div><label class="cb-label" for="cbPctFrom">Initial Value</label><input id="cbPctFrom" type="number" inputmode="decimal" class="cb-input" data-k="from" value="${esc(p.from)}"></div>
            <div><label class="cb-label" for="cbPctTo">New Value</label><input id="cbPctTo" type="number" inputmode="decimal" class="cb-input" data-k="to" value="${esc(p.to)}"></div>
          </div>`;
      }

      wsBodyEl.innerHTML = `
        <div class="cb-seg-bar" role="tablist" aria-label="Percentage modes">
          <button type="button" role="tab" aria-selected="${p.mode === "of"}" class="cb-seg-btn ${p.mode === "of" ? "active" : ""}" data-m="of">% of Number</button>
          <button type="button" role="tab" aria-selected="${p.mode === "disc"}" class="cb-seg-btn ${p.mode === "disc" ? "active" : ""}" data-m="disc">Discount</button>
          <button type="button" role="tab" aria-selected="${p.mode === "chg"}" class="cb-seg-btn ${p.mode === "chg" ? "active" : ""}" data-m="chg">% Change</button>
        </div>
        <div class="cb-panel">${formHTML}</div>
        <div class="cb-result-bento">
          <div class="cb-res-kicker">LIVE RESULT</div>
          <div class="cb-res-val" id="cbPctVal">0</div>
          <div class="cb-res-badges" id="cbPctBadges"></div>
        </div>
      `;

      const updatePctResult = (record) => {
        let valStr = "0";
        let badgesHTML = "";
        let recentMeta = "";
        if (p.mode === "of") {
          const x = parseFloat(p.x) || 0;
          const y = parseFloat(p.y) || 0;
          valStr = formatNum((x / 100) * y);
          badgesHTML = `<span class="cb-mini-tag">${esc(p.x || "0")}% of ${esc(p.y || "0")}</span>`;
          recentMeta = `${p.x || 0}% of ${p.y || 0} = ${valStr}`;
        } else if (p.mode === "disc") {
          const orig = parseFloat(p.price) || 0;
          const disc = parseFloat(p.disc) || 0;
          const saved = (orig * disc) / 100;
          valStr = `₹${formatNum(orig - saved, 2)}`;
          badgesHTML = `<span class="cb-mini-tag">You save ₹${formatNum(saved, 2)}</span>`;
          recentMeta = `Discount • ${valStr}`;
        } else {
          const f = parseFloat(p.from) || 0;
          const t = parseFloat(p.to) || 0;
          const chg = f === 0 ? 0 : ((t - f) / Math.abs(f)) * 100;
          const up = chg >= 0;
          valStr = `${up ? "+" : ""}${formatNum(Math.round(chg * 100) / 100, 2)}%`;
          badgesHTML = `<span class="cb-mini-tag ${up ? "is-pos" : "is-neg"}">${up ? "Increase" : "Decrease"} (${formatNum(t - f, 2)})</span>`;
          recentMeta = `Change • ${valStr}`;
        }
        const vEl = wsBodyEl.querySelector("#cbPctVal");
        const bEl = wsBodyEl.querySelector("#cbPctBadges");
        if (vEl) vEl.textContent = valStr;
        if (bEl) bEl.innerHTML = badgesHTML;
        if (record) {
          persistState();
          recordRecentSoon("percentage", recentMeta);
        }
      };

      updatePctResult(false);

      wsBodyEl.querySelectorAll(".cb-seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.pct.mode = b.dataset.m;
          persistState();
          renderTool("percentage");
        });
      });

      wsBodyEl.querySelectorAll(".cb-input").forEach((inp) => {
        inp.addEventListener("input", () => {
          state.pct[inp.dataset.k] = inp.value;
          updatePctResult(true);
        });
      });
      return;
    }

    if (toolId === "cgpa") {
      const c = state.cgpa;
      let formHTML = "";
      if (c.mode === "c2p") {
        formHTML = `
          <div>
            <label class="cb-label" for="cbCgpaInp">Enter CGPA (0 – 10)</label>
            <input id="cbCgpaInp" type="number" inputmode="decimal" step="0.1" max="10" min="0" class="cb-input" data-k="cgpa" value="${esc(c.cgpa)}">
          </div>
          <div>
            <span class="cb-label">Multiplier</span>
            <div class="cb-seg-bar cols-2">
              <button type="button" class="cb-seg-btn cb-mult-btn ${c.mult === 9.5 ? "active" : ""}" data-m="9.5">CBSE 9.5×</button>
              <button type="button" class="cb-seg-btn cb-mult-btn ${c.mult === 10 ? "active" : ""}" data-m="10">10× Scale</button>
            </div>
          </div>`;
      } else {
        formHTML = `
          <div class="cb-grid-2">
            <div><label class="cb-label" for="cbMarksObt">Obtained Marks</label><input id="cbMarksObt" type="number" inputmode="decimal" class="cb-input" data-k="obt" value="${esc(c.obt)}"></div>
            <div><label class="cb-label" for="cbMarksTot">Total Marks</label><input id="cbMarksTot" type="number" inputmode="decimal" class="cb-input" data-k="tot" value="${esc(c.tot)}"></div>
          </div>`;
      }

      wsBodyEl.innerHTML = `
        <div class="cb-seg-bar cols-2" role="tablist" aria-label="CGPA and Marks modes">
          <button type="button" role="tab" aria-selected="${c.mode === "c2p"}" class="cb-seg-btn cb-cm-btn ${c.mode === "c2p" ? "active" : ""}" data-m="c2p">CGPA → %</button>
          <button type="button" role="tab" aria-selected="${c.mode === "marks"}" class="cb-seg-btn cb-cm-btn ${c.mode === "marks" ? "active" : ""}" data-m="marks">Marks → %</button>
        </div>
        <div class="cb-panel">${formHTML}</div>
        <div class="cb-result-bento">
          <div class="cb-res-kicker">PERCENTAGE SCORE</div>
          <div class="cb-res-val" id="cbCgpaVal">0%</div>
          <div class="cb-res-badges" id="cbCgpaBadges"></div>
        </div>
      `;

      const updateCgpaResult = (record) => {
        let pct = 0;
        let extra = "";
        if (c.mode === "c2p") {
          const val = Math.min(10, Math.max(0, parseFloat(c.cgpa) || 0));
          pct = Math.min(100, Math.round(val * c.mult * 100) / 100);
          extra = `<span class="cb-mini-tag">${esc(c.mult)}× Scale</span>`;
        } else {
          const obt = Math.max(0, parseFloat(c.obt) || 0);
          const tot = Math.max(1, parseFloat(c.tot) || 500);
          pct = Math.round((obt / tot) * 10000) / 100;
          extra = `<span class="cb-mini-tag">${formatNum(obt, 2)} / ${formatNum(tot, 2)}</span>`;
        }
        const valStr = `${formatNum(pct, 2)}%`;
        const vEl = wsBodyEl.querySelector("#cbCgpaVal");
        const bEl = wsBodyEl.querySelector("#cbCgpaBadges");
        if (vEl) vEl.textContent = valStr;
        if (bEl) bEl.innerHTML = `<span class="cb-mini-tag">Grade ${esc(getGrade(pct))}</span>${extra}`;
        if (record) {
          persistState();
          recordRecentSoon("cgpa", valStr);
        }
      };

      updateCgpaResult(false);

      wsBodyEl.querySelectorAll(".cb-cm-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.cgpa.mode = b.dataset.m;
          persistState();
          renderTool("cgpa");
        });
      });

      wsBodyEl.querySelectorAll(".cb-mult-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.cgpa.mult = parseFloat(b.dataset.m);
          wsBodyEl.querySelectorAll(".cb-mult-btn").forEach((x) => x.classList.toggle("active", x === b));
          updateCgpaResult(true);
        });
      });

      wsBodyEl.querySelectorAll(".cb-input").forEach((inp) => {
        inp.addEventListener("input", () => {
          state.cgpa[inp.dataset.k] = inp.value;
          updateCgpaResult(true);
        });
      });
      return;
    }

    if (toolId === "unit") {
      const u = state.unit;
      const keys = Object.keys(UNITS[u.cat]);
      if (!keys.includes(u.from)) u.from = keys[0];
      if (!keys.includes(u.to)) u.to = keys[1] || keys[0];

      wsBodyEl.innerHTML = `
        <div class="cb-seg-bar cols-4" role="tablist" aria-label="Unit categories">
          <button type="button" role="tab" aria-selected="${u.cat === "length"}" class="cb-seg-btn ${u.cat === "length" ? "active" : ""}" data-c="length">Length</button>
          <button type="button" role="tab" aria-selected="${u.cat === "weight"}" class="cb-seg-btn ${u.cat === "weight" ? "active" : ""}" data-c="weight">Weight</button>
          <button type="button" role="tab" aria-selected="${u.cat === "temp"}" class="cb-seg-btn ${u.cat === "temp" ? "active" : ""}" data-c="temp">Temp</button>
          <button type="button" role="tab" aria-selected="${u.cat === "area"}" class="cb-seg-btn ${u.cat === "area" ? "active" : ""}" data-c="area">Area</button>
        </div>

        <div class="cb-panel">
          <div class="cb-grid-2">
            <div><label class="cb-label" for="cbUnitVal">Value</label><input id="cbUnitVal" type="number" inputmode="decimal" class="cb-input" value="${esc(u.val)}"></div>
            <div><label class="cb-label" for="cbUnitFrom">From</label><select class="cb-select" id="cbUnitFrom">${keys.map((k) => `<option value="${esc(k)}" ${k === u.from ? "selected" : ""}>${esc(k)}</option>`).join("")}</select></div>
          </div>
          <button type="button" class="cb-swap-circle" id="cbUnitSwap" aria-label="Swap units" title="Swap units">⇅</button>
          <div>
            <label class="cb-label" for="cbUnitTo">To Unit</label>
            <select class="cb-select" id="cbUnitTo">${keys.map((k) => `<option value="${esc(k)}" ${k === u.to ? "selected" : ""}>${esc(k)}</option>`).join("")}</select>
          </div>
        </div>

        <div class="cb-result-bento">
          <div class="cb-res-kicker">CONVERTED VALUE</div>
          <div class="cb-res-val" id="cbUnitOut">0</div>
          <div class="cb-formula-hint" id="cbUnitHint"></div>
        </div>
      `;

      const updateUnitResult = (record) => {
        const out = formatNum(Math.round(convertUnit(u.val, u.from, u.to, u.cat) * 10000) / 10000, 4);
        let hint = "";
        if (u.cat === "temp") {
          const one = formatNum(Math.round(convertUnit(u.val || 0, u.from, u.to, u.cat) * 100) / 100, 2);
          hint = `${u.val || 0}${u.from} = ${one}${u.to}`;
        } else {
          const ratio = formatNum(Math.round(convertUnit(1, u.from, u.to, u.cat) * 10000) / 10000, 4);
          hint = `1 ${u.from} = ${ratio} ${u.to}`;
        }
        const outEl = wsBodyEl.querySelector("#cbUnitOut");
        const hEl = wsBodyEl.querySelector("#cbUnitHint");
        if (outEl) outEl.textContent = `${out} ${u.to}`;
        if (hEl) hEl.textContent = hint;
        if (record) {
          persistState();
          recordRecentSoon("unit", `${u.val || 0}${u.from} = ${out}${u.to}`);
        }
      };

      updateUnitResult(false);

      wsBodyEl.querySelectorAll(".cb-seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.unit.cat = b.dataset.c;
          persistState();
          renderTool("unit");
        });
      });

      wsBodyEl.querySelector("#cbUnitVal").addEventListener("input", (e) => {
        state.unit.val = e.target.value;
        updateUnitResult(true);
      });
      wsBodyEl.querySelector("#cbUnitFrom").addEventListener("change", (e) => {
        state.unit.from = e.target.value;
        updateUnitResult(true);
      });
      wsBodyEl.querySelector("#cbUnitTo").addEventListener("change", (e) => {
        state.unit.to = e.target.value;
        updateUnitResult(true);
      });
      wsBodyEl.querySelector("#cbUnitSwap").addEventListener("click", () => {
        [state.unit.from, state.unit.to] = [state.unit.to, state.unit.from];
        wsBodyEl.querySelector("#cbUnitFrom").value = state.unit.from;
        wsBodyEl.querySelector("#cbUnitTo").value = state.unit.to;
        updateUnitResult(true);
      });
      return;
    }

    if (toolId === "dates") {
      const d = state.dates;
      const bodyHTML = d.mode === "age"
        ? `
          <div class="cb-panel">
            <div><label class="cb-label" for="cbDob">Date of Birth</label><input type="date" class="cb-input" id="cbDob" value="${esc(d.dob)}"></div>
          </div>
          <div class="cb-result-bento" id="cbDatesResCard"></div>`
        : `
          <div class="cb-panel">
            <div><label class="cb-label" for="cbExamName">Exam Name</label><input type="text" maxlength="40" class="cb-input" id="cbExamName" value="${esc(d.examName)}"></div>
            <div><label class="cb-label" for="cbExamDate">Target Exam Date</label><input type="date" class="cb-input" id="cbExamDate" value="${esc(d.examDate)}"></div>
          </div>
          <div class="cb-result-bento" id="cbDatesResCard"></div>`;

      wsBodyEl.innerHTML = `
        <div class="cb-seg-bar cols-2" role="tablist" aria-label="Age and Dates modes">
          <button type="button" role="tab" aria-selected="${d.mode === "age"}" class="cb-seg-btn ${d.mode === "age" ? "active" : ""}" data-m="age">Age Finder</button>
          <button type="button" role="tab" aria-selected="${d.mode === "exam"}" class="cb-seg-btn ${d.mode === "exam" ? "active" : ""}" data-m="exam">Exam Countdown</button>
        </div>
        ${bodyHTML}
      `;

      const updateDatesResult = (record) => {
        const card = wsBodyEl.querySelector("#cbDatesResCard");
        if (!card) return;
        if (d.mode === "age") {
          const now = new Date();
          now.setHours(0, 0, 0, 0);
          const dob = new Date(d.dob + "T00:00:00");
          if (isNaN(dob.getTime()) || dob > now) {
            card.innerHTML = `<div class="cb-res-kicker">YOUR EXACT AGE</div><div class="cb-formula-hint">Pick a valid birth date in the past.</div>`;
            return;
          }
          let yrs = now.getFullYear() - dob.getFullYear();
          let mos = now.getMonth() - dob.getMonth();
          let dys = now.getDate() - dob.getDate();
          if (dys < 0) {
            mos--;
            dys += new Date(now.getFullYear(), now.getMonth(), 0).getDate();
          }
          if (mos < 0) {
            yrs--;
            mos += 12;
          }
          const nextBday = new Date(now.getFullYear(), dob.getMonth(), dob.getDate());
          if (nextBday < now) nextBday.setFullYear(now.getFullYear() + 1);
          const daysToBday = Math.round((nextBday - now) / (1000 * 60 * 60 * 24));
          const bdayText = daysToBday === 0
            ? "Happy Birthday today! 🎉"
            : `Next birthday in ${daysToBday} ${daysToBday === 1 ? "day" : "days"}`;
          card.innerHTML = `
            <div class="cb-res-kicker">YOUR EXACT AGE</div>
            <div class="cb-grid-3" style="margin-top:10px;">
              <div class="cb-mini-stat"><div class="cb-mini-num">${yrs}</div><div class="cb-mini-lbl">Years</div></div>
              <div class="cb-mini-stat"><div class="cb-mini-num">${mos}</div><div class="cb-mini-lbl">Months</div></div>
              <div class="cb-mini-stat"><div class="cb-mini-num">${dys}</div><div class="cb-mini-lbl">Days</div></div>
            </div>
            <div class="cb-res-badges"><span class="cb-mini-tag">${esc(bdayText)}</span></div>
          `;
          if (record) {
            persistState();
            recordRecentSoon("dates", `${yrs} yrs old`);
          }
        } else {
          const days = getDaysToExam();
          const weeks = (days / 7).toFixed(1);
          const hours = days * 24;
          card.innerHTML = `
            <div class="cb-res-kicker">${esc(d.examName || "EXAM COUNTDOWN")}</div>
            <div class="cb-res-val">${days} ${days === 1 ? "Day" : "Days"}</div>
            <div class="cb-grid-2" style="margin-top:14px;">
              <div class="cb-mini-stat"><div class="cb-mini-num">${weeks}</div><div class="cb-mini-lbl">Weeks Left</div></div>
              <div class="cb-mini-stat"><div class="cb-mini-num">${hours.toLocaleString("en-IN")}</div><div class="cb-mini-lbl">Total Hours</div></div>
            </div>
          `;
          if (hubExamPillEl) hubExamPillEl.textContent = `${days}d left`;
          if (record) {
            persistState();
            recordRecentSoon("dates", `${days}d to exam`);
          }
        }
      };

      updateDatesResult(false);

      wsBodyEl.querySelectorAll(".cb-seg-btn").forEach((b) => {
        b.addEventListener("click", () => {
          state.dates.mode = b.dataset.m;
          persistState();
          renderTool("dates");
        });
      });

      const dobEl = wsBodyEl.querySelector("#cbDob");
      if (dobEl) dobEl.addEventListener("change", (e) => { state.dates.dob = e.target.value; updateDatesResult(true); });

      const nameEl = wsBodyEl.querySelector("#cbExamName");
      const dateEl = wsBodyEl.querySelector("#cbExamDate");
      if (nameEl) nameEl.addEventListener("input", (e) => { state.dates.examName = e.target.value; updateDatesResult(true); });
      if (dateEl) dateEl.addEventListener("change", (e) => { state.dates.examDate = e.target.value; updateDatesResult(true); });
    }
  }

  function build() {
    const view = document.getElementById("calculatorView");
    if (!view || view.dataset.ekCalcReady === "1") return;
    view.dataset.ekCalcReady = "1";
    view.classList.add("ek-calc-view");

    // 1. Mount Bento Hub inside #calculatorView
    const hub = document.createElement("div");
    hub.className = "cb-ambient";
    hub.innerHTML = `
      <div class="cb-shell">
        <button type="button" class="cb-back-pill" id="cbHubBack">
          ${SVG_BACK}
          <span>Back</span>
        </button>

        <header class="cb-header">
          <p class="cb-eyebrow">SMART MATH TOOLS</p>
          <h1 class="cb-title">Calculator</h1>
          <p class="cb-sub">Choose a type</p>
        </header>

        <section class="cb-recent-wrap" aria-label="Recently used calculators">
          <div class="cb-recent-label">Recently used</div>
          <div class="cb-recent-strip" id="cbRecentStrip"></div>
        </section>

        <section class="cb-bento-grid" aria-label="Calculator Types">
          <button type="button" class="cb-bento-card cb-hero-basic" data-tool="basic">
            <div class="cb-card-top">
              <span class="cb-icon-badge" aria-hidden="true">${SVG_CALC}</span>
              <div class="cb-hero-actions">
                <span class="cb-mini-tag" id="cbBasicLiveBadge">128 + 72 = 200</span>
                ${SVG_ARROW_NE}
              </div>
            </div>
            <div class="cb-card-copy">
              <div class="cb-card-title">Basic</div>
              <div class="cb-card-sub">Quick everyday maths</div>
            </div>
          </button>

          <button type="button" class="cb-bento-card" data-tool="scientific">
            <div class="cb-card-top">
              <span class="cb-icon-badge" aria-hidden="true"><span class="cb-fx-text">fx</span></span>
              ${SVG_ARROW_NE}
            </div>
            <div class="cb-card-copy">
              <div class="cb-card-title">Scientific</div>
              <div class="cb-card-sub">sin, cos, log, root</div>
            </div>
          </button>

          <button type="button" class="cb-bento-card" data-tool="cgpa">
            <div class="cb-card-top">
              <span class="cb-icon-badge" aria-hidden="true">${SVG_CAP}</span>
              <span class="cb-mini-tag cb-tag-compact">CBSE 9.5×</span>
            </div>
            <div class="cb-card-copy">
              <div class="cb-card-title">CGPA &amp; Marks</div>
              <div class="cb-card-sub">Grades to percent</div>
            </div>
          </button>

          <button type="button" class="cb-bento-card" data-tool="percentage">
            <span class="cb-icon-badge" aria-hidden="true">${SVG_PCT}</span>
            <div class="cb-card-copy">
              <div class="cb-card-title">Percentage</div>
              <div class="cb-card-sub">Discount &amp; change</div>
            </div>
          </button>

          <button type="button" class="cb-bento-card" data-tool="unit">
            <span class="cb-icon-badge" aria-hidden="true">${SVG_SWAP}</span>
            <div class="cb-card-copy">
              <div class="cb-card-title">Unit Converter</div>
              <div class="cb-card-sub">Length, weight, temp</div>
            </div>
          </button>

          <button type="button" class="cb-bento-card cb-banner" data-tool="dates">
            <span class="cb-icon-badge" aria-hidden="true">${SVG_CAL}</span>
            <div class="cb-card-copy">
              <div class="cb-card-title">Age &amp; Dates</div>
              <div class="cb-card-sub">Exact age &amp; days to your exam</div>
            </div>
            <span class="cb-mini-tag" id="cbHubExamPill">50d left</span>
          </button>
        </section>
      </div>
    `;
    view.appendChild(hub);

    recentStripEl = hub.querySelector("#cbRecentStrip");
    basicLiveBadgeEl = hub.querySelector("#cbBasicLiveBadge");
    hubExamPillEl = hub.querySelector("#cbHubExamPill");

    hub.querySelector("#cbHubBack").addEventListener("click", goHome);
    hub.querySelectorAll(".cb-bento-card").forEach((btn) => {
      btn.addEventListener("click", () => openWorkspace(btn.dataset.tool));
    });

    // 2. Mount Root-Portal Full-Screen Inner Workspace
    wsEl = document.createElement("section");
    wsEl.id = "ekCalcWorkspace";
    wsEl.className = "ek-calc-portal";
    wsEl.setAttribute("role", "dialog");
    wsEl.setAttribute("aria-modal", "true");
    wsEl.setAttribute("aria-hidden", "true");
    wsEl.setAttribute("aria-labelledby", "cbWsTitle");
    wsEl.innerHTML = `
      <header class="cb-ws-header">
        <div class="cb-ws-head-left">
          <button type="button" class="cb-back-pill cb-ws-back" id="cbWsBack">
            ${SVG_BACK}
            <span>Back</span>
          </button>
          <h2 class="cb-ws-title" id="cbWsTitle">Basic</h2>
        </div>
        <span class="cb-mini-tag" id="cbWsBadge">Everyday</span>
      </header>
      <div class="cb-ws-body" id="cbWsBody"></div>
    `;
    document.body.appendChild(wsEl);

    wsTitleEl = wsEl.querySelector("#cbWsTitle");
    wsBadgeEl = wsEl.querySelector("#cbWsBadge");
    wsBodyEl = wsEl.querySelector("#cbWsBody");
    wsEl.querySelector("#cbWsBack").addEventListener("click", closeWorkspace);

    // 3. Mount Root-Portal Toast
    toastEl = document.createElement("div");
    toastEl.id = "ekCalcToast";
    toastEl.className = "ek-calc-toast";
    toastEl.setAttribute("role", "status");
    toastEl.setAttribute("aria-live", "polite");
    toastEl.innerHTML = '<span class="cb-toast-dot" aria-hidden="true"></span><span class="cb-toast-msg"></span>';
    document.body.appendChild(toastEl);

    // 4. Keyboard support for Basic & Scientific
    window.addEventListener("keydown", (e) => {
      if (!state.activeTool || !wsEl.classList.contains("open")) return;
      const tag = document.activeElement?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (state.activeTool !== "basic" && state.activeTool !== "scientific") return;
      const handler = state.activeTool === "basic" ? handleBasicKey : handleSciKey;
      if (/^[0-9.%]$/.test(e.key)) handler(e.key);
      else if (e.key === "+") handler("+");
      else if (e.key === "-") handler("−");
      else if (e.key === "*") handler("×");
      else if (e.key === "/") { e.preventDefault(); handler("÷"); }
      else if (e.key === "(" || e.key === ")") { if (state.activeTool === "scientific") handler(e.key); }
      else if (e.key === "^") { if (state.activeTool === "scientific") handler("^"); }
      else if (e.key === "Enter" || e.key === "=") { e.preventDefault(); handler("="); }
      else if (e.key === "Backspace") handler("BK");
      else if (e.key === "Escape") handler("AC");
    });

    // 5. Android / Browser Back button closes open inner workspace back to Hub
    window.addEventListener("taskora-history-pop", (e) => {
      if (!wsEl.classList.contains("open")) return;
      const overlays = e.detail?.state?.overlays || [];
      if (!overlays.includes("ekCalcWorkspace")) closeWorkspace();
    });

    // Close inner workspace if user switches away from calculatorView via another nav
    window.addEventListener("hashchange", () => {
      if (wsEl.classList.contains("open") && !view.classList.contains("active")) {
        closeWorkspace();
      }
    });

    renderRecentStrip();
    window.ekCalcToast = showToast;
    window.ekCalcOpenTool = openWorkspace;
    window.ekCalcEval = evalMath;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
