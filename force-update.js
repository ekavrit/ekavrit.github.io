(() => {
  "use strict";

  const CURRENT_VERSION="2.0.0";
  const CONFIG_URL = "https://raw.githubusercontent.com/ekavrit/ekavrit.github.io/main/latest-version.json";
  const CACHE_KEY = "novexa_minimum_required_version";
  const DISMISSED_KEY = "ekavrit_update_dismissed_version";
  const DEFAULT_TELEGRAM_URL = "https://t.me/himueditzkd";
  const DEFAULT_TELEGRAM_HANDLE = "@himueditzkd";
  const DEFAULT_WHATS_NEW = [
    "Faster UI & smoother navigation.",
    "Bug fixes & improved study tools."
  ];
  const SEMVER_RE = /^\d+\.\d+\.\d+$/;
  const STYLE_ID = "ekUpdateModalStyles";
  const OVERLAY_ID = "ekUpdateOverlay";
  const TOAST_ID = "ekUpdateToast";

  function isAndroidApk() {
    const cap = window.Capacitor;
    return !!(
      cap &&
      ((typeof cap.isNativePlatform === "function" && cap.isNativePlatform()) ||
        (typeof cap.getPlatform === "function" && cap.getPlatform() === "android"))
    );
  }

  function versionParts(value) {
    return String(value || "0").split(".").map(part => parseInt(part, 10) || 0);
  }

  function isOlder(current, target) {
    const a = versionParts(current);
    const b = versionParts(target);
    const len = Math.max(a.length, b.length);
    for (let i = 0; i < len; i++) {
      if ((a[i] || 0) < (b[i] || 0)) return true;
      if ((a[i] || 0) > (b[i] || 0)) return false;
    }
    return false;
  }

  function isValidSemver(value) {
    return SEMVER_RE.test(String(value || ""));
  }

  function sanitizeTelegramUrl(value) {
    const raw = String(value || "").trim();
    if (!raw) return DEFAULT_TELEGRAM_URL;
    try {
      const parsed = new URL(raw);
      if (parsed.protocol === "https:" && (parsed.hostname === "t.me" || parsed.hostname === "telegram.me")) {
        return parsed.href;
      }
    } catch {}
    return DEFAULT_TELEGRAM_URL;
  }

  function sanitizeHandle(value, url) {
    const raw = String(value || "").trim();
    if (/^@[A-Za-z0-9_]{3,64}$/.test(raw)) return raw;
    try {
      const parsed = new URL(url);
      const slug = parsed.pathname.replace(/^\/+|\/+$/g, "");
      if (/^[A-Za-z0-9_]{3,64}$/.test(slug)) return "@" + slug;
    } catch {}
    return DEFAULT_TELEGRAM_HANDLE;
  }

  function sanitizeWhatsNew(items) {
    if (!Array.isArray(items)) return DEFAULT_WHATS_NEW;
    const clean = items
      .map(item => String(item || "").trim())
      .filter(Boolean)
      .slice(0, 4);
    return clean.length ? clean : DEFAULT_WHATS_NEW;
  }

  function readStorage(key) {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  }

  function writeStorage(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch {}
  }

  function isDismissedForVersion(targetVersion) {
    const dismissed = readStorage(DISMISSED_KEY);
    if (!dismissed || !isValidSemver(dismissed)) return false;
    return !isOlder(dismissed, targetVersion);
  }

  function injectStyles() {
    if (document.getElementById(STYLE_ID)) return;
    const style = document.createElement("style");
    style.id = STYLE_ID;
    style.textContent = [
      ".ek-update-overlay{--ek-up-bg:rgba(3,10,7,0.66);--ek-up-surface:rgba(10,28,22,0.92);--ek-up-surface-inner:rgba(4,15,11,0.72);--ek-up-accent:#34D399;--ek-up-accent-strong:#10B981;--ek-up-accent-mint:#A7F3D0;--ek-up-accent-soft:rgba(52,211,153,0.14);--ek-up-accent-glow:rgba(16,185,129,0.36);--ek-up-text:#FFFFFF;--ek-up-muted:rgba(209,250,229,0.72);--ek-up-border:rgba(52,211,153,0.24);position:fixed;inset:0;z-index:2147483640;background:var(--ek-up-bg);backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px);display:flex;align-items:center;justify-content:center;padding:20px;font-family:'Plus Jakarta Sans',Manrope,-apple-system,BlinkMacSystemFont,sans-serif;font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased;-webkit-tap-highlight-color:transparent;opacity:0;pointer-events:none;transition:opacity .26s ease;box-sizing:border-box}",
      ".ek-update-overlay *,.ek-update-overlay *::before,.ek-update-overlay *::after{box-sizing:border-box}",
      ".ek-update-overlay.is-open{opacity:1;pointer-events:auto}",
      ".ek-update-card{position:relative;width:100%;max-width:336px;border-radius:26px;padding:20px 20px 16px;background:var(--ek-up-surface);backdrop-filter:blur(20px);-webkit-backdrop-filter:blur(20px);border:1px solid var(--ek-up-border);box-shadow:0 26px 60px rgba(0,0,0,0.76),0 0 34px rgba(16,185,129,0.14),inset 0 1px 0 rgba(255,255,255,0.10);overflow:hidden;opacity:0;transform:scale(0.92) translateY(8px);transition:transform .36s cubic-bezier(.22,1,.36,1),opacity .26s ease;text-align:left}",
      ".ek-update-overlay.is-open .ek-update-card{opacity:1;transform:scale(1) translateY(0)}",
      ".ek-update-glow{position:absolute;top:-60px;left:50%;transform:translateX(-50%);width:240px;height:130px;border-radius:50%;background:radial-gradient(circle,rgba(52,211,153,0.32) 0%,transparent 72%);filter:blur(20px);pointer-events:none;z-index:0}",
      ".ek-update-inner{position:relative;z-index:2;display:flex;flex-direction:column}",
      ".ek-update-head{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:16px}",
      ".ek-update-badge-ico{width:44px;height:44px;border-radius:14px;background:linear-gradient(145deg,rgba(52,211,153,0.24),rgba(16,185,129,0.08));border:1px solid rgba(52,211,153,0.38);color:var(--ek-up-accent);display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;box-shadow:0 8px 20px rgba(16,185,129,0.22),inset 0 1px 0 rgba(255,255,255,0.18)}",
      ".ek-update-head-right{display:flex;align-items:center;gap:8px}",
      ".ek-ver-pill{font-size:11px;font-weight:800;color:var(--ek-up-accent-mint);background:var(--ek-up-accent-soft);border:1px solid rgba(52,211,153,0.32);padding:5px 10px;border-radius:999px;white-space:nowrap}",
      ".ek-close-btn{appearance:none;width:32px;height:32px;border-radius:50%;border:1px solid var(--ek-up-border);background:rgba(255,255,255,0.05);color:var(--ek-up-muted);font-family:inherit;font-size:18px;line-height:1;display:inline-flex;align-items:center;justify-content:center;padding:0;cursor:pointer;transition:background .18s ease,color .18s ease,transform .15s ease}",
      ".ek-close-btn:hover{background:var(--ek-up-accent-soft);color:#FFFFFF}",
      ".ek-close-btn:active{transform:scale(0.92)}",
      ".ek-update-title{margin:0 0 6px;font-size:19px;font-weight:800;letter-spacing:-0.02em;color:var(--ek-up-text);line-height:1.22}",
      ".ek-update-sub{margin:0 0 14px;font-size:13.5px;font-weight:500;color:var(--ek-up-muted);line-height:1.5}",
      ".ek-whats-new{background:var(--ek-up-surface-inner);border:1px solid rgba(52,211,153,0.15);border-radius:16px;padding:11px 13px;margin-bottom:13px;display:flex;flex-direction:column;gap:7px}",
      ".ek-wn-item{display:flex;align-items:flex-start;gap:8px;font-size:12px;font-weight:500;color:rgba(236,253,245,0.84);line-height:1.38}",
      ".ek-wn-dot{width:6px;height:6px;border-radius:50%;background:var(--ek-up-accent);box-shadow:0 0 8px var(--ek-up-accent);margin-top:5px;flex-shrink:0}",
      ".ek-tg-pill{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:7px 7px 7px 12px;border-radius:14px;background:var(--ek-up-surface-inner);border:1px solid var(--ek-up-border);margin-bottom:14px}",
      ".ek-tg-handle{display:inline-flex;align-items:center;gap:7px;font-size:12.5px;font-weight:700;color:var(--ek-up-accent-mint);min-width:0}",
      ".ek-tg-handle svg{color:var(--ek-up-accent);flex-shrink:0}",
      ".ek-copy-btn{appearance:none;border:1px solid rgba(52,211,153,0.32);background:var(--ek-up-accent-soft);color:var(--ek-up-accent-mint);font-family:inherit;font-size:11px;font-weight:800;padding:5.5px 11px;border-radius:9px;cursor:pointer;white-space:nowrap;transition:all .18s ease}",
      ".ek-copy-btn:hover{background:rgba(52,211,153,0.24);color:#FFFFFF}",
      ".ek-copy-btn:active{transform:scale(0.94)}",
      ".ek-copy-btn.is-copied{background:var(--ek-up-accent);border-color:var(--ek-up-accent);color:#04150F}",
      ".ek-btn-primary{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;height:48px;border-radius:15px;text-decoration:none;background:linear-gradient(135deg,#34D399 0%,#10B981 100%);color:#04150F;font-family:inherit;font-size:14.5px;font-weight:800;letter-spacing:-0.01em;box-shadow:0 10px 26px var(--ek-up-accent-glow),inset 0 1px 0 rgba(255,255,255,0.38);transition:transform .15s cubic-bezier(.22,1,.36,1),filter .2s ease}",
      ".ek-btn-primary:hover{filter:brightness(1.05)}",
      ".ek-btn-primary:active{transform:scale(0.97)}",
      ".ek-btn-later{appearance:none;width:100%;border:none;background:transparent;color:var(--ek-up-muted);font-family:inherit;font-size:13px;font-weight:600;padding:11px 8px 3px;cursor:pointer;transition:color .18s ease}",
      ".ek-btn-later:hover{color:#FFFFFF}",
      ".ek-update-toast{position:fixed;top:calc(env(safe-area-inset-top,0px) + 18px);left:50%;transform:translateX(-50%) translateY(-14px);z-index:2147483645;background:rgba(9,34,25,0.96);border:1px solid rgba(52,211,153,0.38);color:#F4FBF8;font-family:'Plus Jakarta Sans',Manrope,-apple-system,BlinkMacSystemFont,sans-serif;font-size:11.5px;font-weight:600;padding:8px 14px;border-radius:999px;display:inline-flex;align-items:center;gap:7px;box-shadow:0 12px 30px rgba(0,0,0,0.72);opacity:0;pointer-events:none;transition:all .28s cubic-bezier(.22,1,.36,1);white-space:nowrap;max-width:calc(100% - 28px)}",
      ".ek-update-toast.show{opacity:1;transform:translateX(-50%) translateY(0)}",
      ".ek-update-toast-dot{width:6.5px;height:6.5px;border-radius:50%;background:#34D399;flex-shrink:0}"
    ].join("");
    document.head.appendChild(style);
  }

  function createSvg(tagAttrs, paths) {
    const svgNS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(svgNS, "svg");
    Object.keys(tagAttrs).forEach(k => svg.setAttribute(k, tagAttrs[k]));
    svg.setAttribute("aria-hidden", "true");
    paths.forEach(item => {
      const el = document.createElementNS(svgNS, item.tag);
      Object.keys(item.attrs).forEach(k => el.setAttribute(k, item.attrs[k]));
      svg.appendChild(el);
    });
    return svg;
  }

  function showToast(message) {
    let toast = document.getElementById(TOAST_ID);
    if (!toast) {
      toast = document.createElement("div");
      toast.id = TOAST_ID;
      toast.className = "ek-update-toast";
      toast.setAttribute("role", "status");
      toast.setAttribute("aria-live", "polite");
      const dot = document.createElement("span");
      dot.className = "ek-update-toast-dot";
      dot.setAttribute("aria-hidden", "true");
      const msg = document.createElement("span");
      msg.className = "ek-update-toast-msg";
      toast.append(dot, msg);
      document.body.appendChild(toast);
    }
    const textEl = toast.querySelector(".ek-update-toast-msg");
    if (textEl) textEl.textContent = message;
    clearTimeout(toast._ekTimer);
    requestAnimationFrame(() => toast.classList.add("show"));
    toast._ekTimer = setTimeout(() => toast.classList.remove("show"), 2600);
  }

  function fallbackExecCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.cssText = "position:fixed;top:-9999px;left:-9999px;opacity:0;pointer-events:none";
    document.body.appendChild(ta);
    ta.select();
    let ok = false;
    try {
      ok = document.execCommand("copy");
    } catch {
      ok = false;
    }
    document.body.removeChild(ta);
    return ok;
  }

  async function copyTelegramLink(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch {}
    }
    return fallbackExecCopy(text);
  }

  function telegramIcon(size) {
    return createSvg(
      { width: String(size), height: String(size), viewBox: "0 0 24 24", fill: "currentColor" },
      [
        {
          tag: "path",
          attrs: {
            d: "M21.93 3.24a1.2 1.2 0 0 0-1.26-.19L2.63 10.35a1.15 1.15 0 0 0 .06 2.15l4.48 1.54 1.72 5.44a1.05 1.05 0 0 0 1.76.42l2.58-2.55 4.78 3.52a1.2 1.2 0 0 0 1.88-.72l2.75-15.65a1.2 1.2 0 0 0-.71-1.26ZM9.56 14.34l-.35 3.19-1.15-3.64 9.52-6.18-8.02 6.63Z"
          }
        }
      ]
    );
  }

  function showUpdate(config, targetVersion) {
    const existing = document.getElementById(OVERLAY_ID);
    if (existing) {
      const existingPill = existing.querySelector(".ek-ver-pill");
      if (existingPill) existingPill.textContent = "v" + CURRENT_VERSION + " \u2192 v" + targetVersion;
      existing.dataset.targetVersion = targetVersion;
      return;
    }

    injectStyles();

    const telegramUrl = sanitizeTelegramUrl(config && config.telegramUrl);
    const telegramHandle = sanitizeHandle(config && config.telegramHandle, telegramUrl);
    const whatsNewItems = sanitizeWhatsNew(config && config.whatsNew);
    const prevOverflow = document.documentElement.style.overflow;
    let copyTimer = null;

    const overlay = document.createElement("div");
    overlay.id = OVERLAY_ID;
    overlay.className = "ek-update-overlay";
    overlay.dataset.targetVersion = targetVersion;
    overlay.setAttribute("role", "dialog");
    overlay.setAttribute("aria-modal", "true");
    overlay.setAttribute("aria-labelledby", "ekUpdateTitle");

    const card = document.createElement("article");
    card.className = "ek-update-card";

    const glow = document.createElement("div");
    glow.className = "ek-update-glow";
    glow.setAttribute("aria-hidden", "true");

    const inner = document.createElement("div");
    inner.className = "ek-update-inner";

    // Header row
    const head = document.createElement("div");
    head.className = "ek-update-head";

    const badge = document.createElement("span");
    badge.className = "ek-update-badge-ico";
    badge.setAttribute("aria-hidden", "true");
    badge.appendChild(
      createSvg(
        {
          width: "21",
          height: "21",
          viewBox: "0 0 24 24",
          fill: "none",
          stroke: "currentColor",
          "stroke-width": "2.3",
          "stroke-linecap": "round",
          "stroke-linejoin": "round"
        },
        [
          { tag: "path", attrs: { d: "M12 19V5" } },
          { tag: "polyline", attrs: { points: "5 12 12 5 19 12" } },
          { tag: "path", attrs: { d: "M19 4v3" } },
          { tag: "path", attrs: { d: "M17.5 5.5h3" } }
        ]
      )
    );

    const headRight = document.createElement("div");
    headRight.className = "ek-update-head-right";

    const verPill = document.createElement("span");
    verPill.className = "ek-ver-pill";
    verPill.textContent = "v" + CURRENT_VERSION + " \u2192 v" + targetVersion;

    const btnClose = document.createElement("button");
    btnClose.type = "button";
    btnClose.className = "ek-close-btn";
    btnClose.id = "ekUpdateCloseBtn";
    btnClose.setAttribute("aria-label", "Close update dialog");
    btnClose.textContent = "\u00D7";

    headRight.append(verPill, btnClose);
    head.append(badge, headRight);

    // Title & subtitle
    const title = document.createElement("h2");
    title.className = "ek-update-title";
    title.id = "ekUpdateTitle";
    title.textContent = "New Update Available";

    const subtitle = document.createElement("p");
    subtitle.className = "ek-update-sub";
    subtitle.textContent = "Download New Version Of Ekavrit From Telegram";

    // Compact What's New strip
    const whatsNew = document.createElement("div");
    whatsNew.className = "ek-whats-new";
    whatsNewItems.forEach(text => {
      const row = document.createElement("div");
      row.className = "ek-wn-item";
      const dot = document.createElement("span");
      dot.className = "ek-wn-dot";
      dot.setAttribute("aria-hidden", "true");
      const label = document.createElement("span");
      label.textContent = text;
      row.append(dot, label);
      whatsNew.appendChild(row);
    });

    // Telegram channel pill with 1-tap copy
    const tgPill = document.createElement("div");
    tgPill.className = "ek-tg-pill";

    const tgHandle = document.createElement("span");
    tgHandle.className = "ek-tg-handle";
    const handleText = document.createElement("span");
    handleText.textContent = telegramHandle;
    tgHandle.append(telegramIcon(16), handleText);

    const btnCopy = document.createElement("button");
    btnCopy.type = "button";
    btnCopy.className = "ek-copy-btn";
    btnCopy.id = "ekUpdateCopyBtn";
    btnCopy.textContent = "Copy";

    tgPill.append(tgHandle, btnCopy);

    // Primary Telegram CTA
    const btnPrimary = document.createElement("a");
    btnPrimary.className = "ek-btn-primary";
    btnPrimary.id = "ekUpdateTelegramBtn";
    btnPrimary.href = telegramUrl;
    btnPrimary.target = "_blank";
    btnPrimary.rel = "noopener noreferrer";
    const primaryLabel = document.createElement("span");
    primaryLabel.textContent = "Download on Telegram \u2197";
    btnPrimary.append(telegramIcon(18), primaryLabel);

    // Secondary optional dismiss button
    const btnLater = document.createElement("button");
    btnLater.type = "button";
    btnLater.className = "ek-btn-later";
    btnLater.id = "ekUpdateLaterBtn";
    btnLater.textContent = "Maybe Later";

    inner.append(head, title, subtitle, whatsNew, tgPill, btnPrimary, btnLater);
    card.append(glow, inner);
    overlay.appendChild(card);

    function onKeyDown(e) {
      if (e.key === "Escape") dismissModal();
    }

    function dismissModal() {
      if (!overlay.classList.contains("is-open")) return;
      const versionToDismiss = overlay.dataset.targetVersion || targetVersion;
      writeStorage(DISMISSED_KEY, versionToDismiss);
      overlay.classList.remove("is-open");
      document.documentElement.style.overflow = prevOverflow;
      window.removeEventListener("keydown", onKeyDown);
      clearTimeout(copyTimer);
      showToast("Reminder snoozed \u2014 you can update anytime");
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      }, 320);
    }

    btnClose.addEventListener("click", dismissModal);
    btnLater.addEventListener("click", dismissModal);
    overlay.addEventListener("click", e => {
      if (e.target === overlay) dismissModal();
    });
    window.addEventListener("keydown", onKeyDown);

    btnCopy.addEventListener("click", async () => {
      const copied = await copyTelegramLink(telegramUrl);
      if (!copied) {
        showToast("Could not copy link");
        return;
      }
      btnCopy.textContent = "Copied \u2713";
      btnCopy.classList.add("is-copied");
      clearTimeout(copyTimer);
      copyTimer = setTimeout(() => {
        btnCopy.textContent = "Copy";
        btnCopy.classList.remove("is-copied");
      }, 1800);
    });

    document.documentElement.style.overflow = "hidden";
    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add("is-open"));
  }

  function resolveTargetVersion(config) {
    if (!config || typeof config !== "object") return null;
    const minVer = isValidSemver(config.minimumVersion) ? String(config.minimumVersion) : null;
    const latestVer = isValidSemver(config.latestVersion) ? String(config.latestVersion) : null;
    if (latestVer && minVer) return isOlder(minVer, latestVer) ? latestVer : minVer;
    return latestVer || minVer;
  }

  function evaluate(config) {
    if (!isAndroidApk()) return;
    const targetVersion = resolveTargetVersion(config);
    if (!targetVersion) return;
    if (!isOlder(CURRENT_VERSION, targetVersion)) return;
    if (isDismissedForVersion(targetVersion)) return;
    showUpdate(config, targetVersion);
  }

  async function check() {
    if (!isAndroidApk()) return;
    const cached = readStorage(CACHE_KEY);
    if (cached && isValidSemver(cached)) {
      evaluate({ minimumVersion: cached });
    }
    try {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(CONFIG_URL + "?v=" + Date.now(), {
        cache: "no-store",
        signal: controller.signal
      });
      clearTimeout(timer);
      if (!response.ok) throw new Error("Version service unavailable");
      const config = await response.json();
      const targetVersion = resolveTargetVersion(config);
      if (!targetVersion) throw new Error("Invalid version configuration");
      writeStorage(CACHE_KEY, targetVersion);
      evaluate(config);
    } catch (error) {
      console.info("EKAVRIT version check used cached policy when available.", error);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", check, { once: true });
  } else {
    check();
  }
})();