/* ============================================================================
   EKAVRIT — Hybrid Profile UI ("Glass Accordion" + "Flow Rail")
   Wires the sequential 5-section Profile view to existing Firebase Auth,
   localStorage / appData persistence, and EKAVRIT's live theme engine.
   Does NOT modify or replace Firebase Auth / Login / Sign-In logic.
   ============================================================================ */
(() => {
  "use strict";

  const STATE_KEY = "taskora-v1";
  const DEFAULT_THEME = "midnight-emerald";
  const INSTAGRAM_URL = "https://www.instagram.com/xit_himu?igsh=MTVodjY5M2tuNjNjcA==";
  const TELEGRAM_URL = "https://t.me/himueditzkd";

  const THEME_SWATCHES = [
    { id: "midnight-emerald", name: "Midnight Emerald", swatches: ["#091512", "#10B981", "#34D399"] },
    { id: "dusty-rose",       name: "Dusty Rose",       swatches: ["#FCF8F9", "#98546D", "#6E2040"] },
    { id: "midnight-slate",   name: "Midnight Slate",   swatches: ["#0F1320", "#6366F1", "#A5B4FC"] },
    { id: "oled-emerald",     name: "OLED Emerald",     swatches: ["#000000", "#18221F", "#34D399"] },
    { id: "dark",             name: "Dark",             swatches: ["#040911", "#0284C7", "#38BDF8"] },
    { id: "light",            name: "Light",            swatches: ["#211D2B", "#B9A8E7", "#E6A0BB"] }
  ];

  const CHECK_SVG = '<svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>';

  const $ = (id) => document.getElementById(id);

  function readState() {
    try {
      const parsed = JSON.parse(localStorage.getItem(STATE_KEY) || "{}");
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
      return {};
    }
  }

  function writeState(nextState) {
    localStorage.setItem(STATE_KEY, JSON.stringify(nextState));
    window.dispatchEvent(new CustomEvent("taskora-state-changed"));
  }

  function showToast(msg) {
    const el = $("toast");
    if (!el) return;
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => el.classList.remove("show"), 2200);
  }

  function getThemes() {
    const source = Array.isArray(window.taskoraThemes) && window.taskoraThemes.length
      ? window.taskoraThemes
      : THEME_SWATCHES;
    const swatchMap = new Map(THEME_SWATCHES.map((t) => [t.id, t.swatches]));
    return source.map((t) => ({
      id: t.id,
      name: t.name,
      swatches: swatchMap.get(t.id) || ["#091512", "#10B981", "#34D399"]
    }));
  }

  function activeThemeId() {
    const allowed = new Set(getThemes().map((t) => t.id));
    const current = document.documentElement.dataset.theme;
    if (allowed.has(current)) return current;
    const saved = localStorage.getItem("taskora_theme");
    if (allowed.has(saved)) return saved;
    return DEFAULT_THEME;
  }

  function buildProfilePanel() {
    const panel = $("profilePanel");
    if (!panel || panel.dataset.ekHybridReady === "1") return;
    const body = panel.querySelector(".screen-body");
    if (!body) return;

    panel.classList.add("ek-profile-view");
    panel.dataset.ekHybridReady = "1";

    const head = panel.querySelector(".screen-head");
    if (head && !head.querySelector(".ep-brand-tag")) {
      const tag = document.createElement("span");
      tag.className = "ep-brand-tag";
      tag.textContent = "EKAVRIT";
      head.append(tag);
    }

    body.innerHTML = `
      <div class="ep-stack">

        <!-- 1. Top Profile Header (Glass Accordion Style | Gmail Hidden) -->
        <article class="ep-glass-card">
          <div class="ep-header-row">
            <div class="ep-avatar" id="ekProfAvatar" aria-hidden="true">S</div>
            <div class="ep-header-info">
              <h2 class="ep-name" id="ekProfName">EKAVRIT Student</h2>
              <div class="ep-meta-pill" id="ekProfMeta">Student Profile</div>
            </div>
            <button type="button" class="ep-logout-btn" id="ekProfLogout" aria-label="Logout">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>
                <polyline points="16 17 21 12 16 7"/>
                <line x1="21" y1="12" x2="9" y2="12"/>
              </svg>
              <span>Logout</span>
            </button>
          </div>
        </article>

        <!-- 2. Edit Your Profile ↓ (Glass Accordion | Collapsible | Gmail Editable Here) -->
        <article class="ep-glass-card">
          <button type="button" class="ep-acc-trigger" data-ep-drawer="ekDrawerEdit" aria-expanded="false" aria-controls="ekDrawerEdit">
            <span class="ep-acc-left">
              <span class="ep-acc-icon" aria-hidden="true">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/>
                  <circle cx="9" cy="7" r="4"/>
                  <path d="m17 11 2 2 4-4"/>
                </svg>
              </span>
              <span class="ep-acc-copy">
                <span class="ep-acc-title">Edit Your Profile</span>
                <span class="ep-acc-sub">Name, Gmail, Class, Age</span>
              </span>
            </span>
            <span class="ep-acc-arrow" aria-hidden="true">↓</span>
          </button>

          <div class="ep-drawer-wrap" id="ekDrawerEdit">
            <div class="ep-drawer-inner">
              <form class="ep-form" id="ekEditProfileForm">
                <div class="ep-field">
                  <label class="ep-label" for="ekEditName">Change Your Name</label>
                  <input id="ekEditName" type="text" maxlength="40" class="ep-input" placeholder="Your full name" required />
                </div>
                <div class="ep-field">
                  <label class="ep-label" for="ekEditGmail">Change Your Gmail</label>
                  <input id="ekEditGmail" type="email" inputmode="email" maxlength="120" class="ep-input" placeholder="you@gmail.com" />
                  <small class="ep-field-hint">Saved to your profile contact info; your Firebase sign-in email stays managed by Authentication.</small>
                </div>
                <div class="ep-grid-2">
                  <div class="ep-field">
                    <label class="ep-label" for="ekEditClass">Change Your Class</label>
                    <select id="ekEditClass" class="ep-select">
                      <option value="">Select class</option>
                      <option value="Class 5">Class 5</option>
                      <option value="Class 6">Class 6</option>
                      <option value="Class 7">Class 7</option>
                      <option value="Class 8">Class 8</option>
                      <option value="Class 9">Class 9</option>
                      <option value="Class 10">Class 10</option>
                      <option value="Class 11">Class 11</option>
                      <option value="Class 12">Class 12</option>
                      <option value="College">College</option>
                      <option value="Competitive Exam">Competitive Exam</option>
                    </select>
                  </div>
                  <div class="ep-field">
                    <label class="ep-label" for="ekEditAge">Change Your Age</label>
                    <input id="ekEditAge" type="number" min="8" max="60" inputmode="numeric" class="ep-input" placeholder="e.g. 17" />
                  </div>
                </div>
                <button type="submit" class="ep-btn-primary" id="ekSaveProfileBtn">Save Changes</button>
              </form>
            </div>
          </div>
        </article>

        <!-- 3. App Theme Colour ↓ (Flow Rail | Collapsible) -->
        <div class="ep-flow-rail">
          <div class="ep-rail-item">
            <div class="ep-rail-node" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/>
                <circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/>
                <circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/>
                <circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/>
                <path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/>
              </svg>
            </div>
            <article class="ep-rail-card">
              <button type="button" class="ep-acc-trigger" data-ep-drawer="ekDrawerTheme" aria-expanded="false" aria-controls="ekDrawerTheme">
                <span class="ep-acc-left">
                  <span class="ep-acc-copy">
                    <span class="ep-acc-title">App Theme Colour</span>
                    <span class="ep-theme-badge" id="ekActiveThemeBadge">
                      <span class="ep-theme-dot" aria-hidden="true"></span>
                      <span id="ekActiveThemeName">Midnight Emerald</span>
                    </span>
                  </span>
                </span>
                <span class="ep-acc-arrow" aria-hidden="true">↓</span>
              </button>

              <div class="ep-drawer-wrap" id="ekDrawerTheme">
                <div class="ep-drawer-inner">
                  <div class="ep-theme-grid" id="ekThemeGrid"></div>
                </div>
              </div>
            </article>
          </div>
        </div>

        <!-- 4. About Developer (Glass Accordion Style) -->
        <article class="ep-glass-card">
          <div class="ep-dev-head">
            <span class="ep-dev-label">About Developer</span>
            <span class="ep-dev-badge">Creator</span>
          </div>
          <h2 class="ep-dev-name">Himanshu KD</h2>
          <div class="ep-dev-loc">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
              <circle cx="12" cy="10" r="3"/>
            </svg>
            <span>From Bihar</span>
          </div>

          <p class="ep-contact-label">Contact Us</p>
          <div class="ep-social-row">
            <a href="${INSTAGRAM_URL}" target="_blank" rel="noopener noreferrer" class="ep-social-btn" aria-label="Instagram">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <rect x="2" y="2" width="20" height="20" rx="5" ry="5"/>
                <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z"/>
                <line x1="17.5" y1="6.5" x2="17.51" y2="6.5"/>
              </svg>
              <span>Instagram</span>
            </a>
            <a href="${TELEGRAM_URL}" target="_blank" rel="noopener noreferrer" class="ep-social-btn" aria-label="Telegram">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                <path d="m22 2-7 20-4-9-9-4Z"/>
                <path d="M22 2 11 13"/>
              </svg>
              <span>Telegram</span>
            </a>
          </div>
        </article>

        <!-- 5. About App ↓ & What's New ↓ (Flow Rail | Connected Collapsible Drawers) -->
        <div class="ep-flow-rail">
          <div class="ep-rail-item">
            <div class="ep-rail-node" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <circle cx="12" cy="12" r="10"/>
                <path d="M12 16v-4"/>
                <path d="M12 8h.01"/>
              </svg>
            </div>
            <article class="ep-rail-card">
              <button type="button" class="ep-acc-trigger" data-ep-drawer="ekDrawerAboutApp" aria-expanded="false" aria-controls="ekDrawerAboutApp">
                <span class="ep-acc-left">
                  <span class="ep-acc-copy">
                    <span class="ep-acc-title">About App</span>
                    <span class="ep-acc-sub">EKAVRIT • Everything. In One Flow.</span>
                  </span>
                </span>
                <span class="ep-acc-arrow" aria-hidden="true">↓</span>
              </button>

              <div class="ep-drawer-wrap" id="ekDrawerAboutApp">
                <div class="ep-drawer-inner ep-drawer-body-bordered">
                  <p class="ep-app-desc">
                    <strong>EKAVRIT</strong> is an all-in-one student study and productivity workspace built to keep daily classes, tasks, focus timers, and doubts calm, structured, and distraction-free.
                  </p>
                  <div class="ep-feature-chips">
                    <span class="ep-feature-chip">Timetable</span>
                    <span class="ep-feature-chip">To-Do List</span>
                    <span class="ep-feature-chip">Watch</span>
                    <span class="ep-feature-chip">Calculator</span>
                    <span class="ep-feature-chip">Live Group Study</span>
                    <span class="ep-feature-chip">Community</span>
                    <span class="ep-feature-chip">Songfy</span>
                    <span class="ep-feature-chip">Motivation</span>
                    <span class="ep-feature-chip">Game</span>
                    <span class="ep-feature-chip">Anu AI</span>
                  </div>
                </div>
              </div>
            </article>
          </div>

          <div class="ep-rail-item">
            <div class="ep-rail-node" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
                <path d="m12 3-1.912 5.813a2 2 0 0 1-1.275 1.275L3 12l5.813 1.912a2 2 0 0 1 1.275 1.275L12 21l1.912-5.813a2 2 0 0 1 1.275-1.275L21 12l-5.813-1.912a2 2 0 0 1-1.275-1.275L12 3Z"/>
              </svg>
            </div>
            <article class="ep-rail-card">
              <button type="button" class="ep-acc-trigger" data-ep-drawer="ekDrawerWhatsNew" aria-expanded="false" aria-controls="ekDrawerWhatsNew">
                <span class="ep-acc-left">
                  <span class="ep-acc-copy">
                    <span class="ep-acc-title">What's New</span>
                    <span class="ep-acc-sub">Release highlights</span>
                  </span>
                </span>
                <span class="ep-acc-right">
                  <span class="ep-version-pill">v1.5 · Latest</span>
                  <span class="ep-acc-arrow" aria-hidden="true">↓</span>
                </span>
              </button>

              <div class="ep-drawer-wrap" id="ekDrawerWhatsNew">
                <div class="ep-drawer-inner ep-drawer-body-bordered">
                  <p class="ep-whatsnew-title">Hybrid Profile &amp; Watcher Core Update</p>
                  <div class="ep-updates-list">
                    <div class="ep-update-item">
                      <span class="ep-update-dot" aria-hidden="true"></span>
                      <div>
                        <span class="ep-update-heading">Midnight Emerald default theme</span>
                        <span class="ep-update-desc">Fresh dark emerald palette across EKAVRIT whenever no saved theme is selected.</span>
                      </div>
                    </div>
                    <div class="ep-update-item">
                      <span class="ep-update-dot" aria-hidden="true"></span>
                      <div>
                        <span class="ep-update-heading">Blinking Anu AI Watcher Core login</span>
                        <span class="ep-update-desc">Interactive eye-tracking mascot with Privacy &amp; Peek modes on password input.</span>
                      </div>
                    </div>
                    <div class="ep-update-item">
                      <span class="ep-update-dot" aria-hidden="true"></span>
                      <div>
                        <span class="ep-update-heading">Redesigned Hybrid Profile</span>
                        <span class="ep-update-desc">Collapsible Glass Accordion cards paired with glowing Flow Rail timeline sections.</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </div>

        <footer class="ep-footer">
          <strong>Ekavrit</strong> • Plan gently. Make progress.
        </footer>

      </div>
    `;

    // Smooth collapsible accordion toggles
    panel.querySelectorAll(".ep-acc-trigger[data-ep-drawer]").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const drawerId = trigger.getAttribute("data-ep-drawer");
        const drawer = $(drawerId);
        if (!drawer) return;
        const open = drawer.classList.toggle("open");
        trigger.setAttribute("aria-expanded", String(open));
      });
    });

    // Save Profile form (syncs displayName to Firebase + profileMeta to localStorage/appData)
    const form = $("ekEditProfileForm");
    if (form) {
      form.addEventListener("submit", async (e) => {
        e.preventDefault();
        const saveBtn = $("ekSaveProfileBtn");
        const name = ($("ekEditName")?.value || "").trim().slice(0, 40);
        const gmail = ($("ekEditGmail")?.value || "").trim().slice(0, 120);
        const studentClass = ($("ekEditClass")?.value || "").trim();
        const rawAge = ($("ekEditAge")?.value || "").trim();
        const ageNum = rawAge ? Number(rawAge) : NaN;
        const age = Number.isFinite(ageNum) && ageNum >= 8 && ageNum <= 60 ? String(Math.round(ageNum)) : "";

        if (!name) {
          showToast("Please enter your name");
          $("ekEditName")?.focus();
          return;
        }
        if (gmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(gmail)) {
          showToast("Please enter a valid Gmail / email");
          $("ekEditGmail")?.focus();
          return;
        }

        if (saveBtn) saveBtn.disabled = true;
        try {
          const user = window.taskoraCloud?.getUser?.();
          if (user && window.taskoraCloud?.saveProfile) {
            await window.taskoraCloud.saveProfile(name);
          }
          const st = readState();
          st.profileMeta = {
            ...(st.profileMeta && typeof st.profileMeta === "object" ? st.profileMeta : {}),
            name,
            gmail,
            studentClass,
            age,
            updatedAt: Date.now()
          };
          writeState(st);

          const hello = $("helloName");
          if (hello) hello.textContent = "Hello, " + name + "!";
          refreshProfile();

          // Collapse Edit drawer after saving
          const drawer = $("ekDrawerEdit");
          const trigger = panel.querySelector('[data-ep-drawer="ekDrawerEdit"]');
          if (drawer) drawer.classList.remove("open");
          if (trigger) trigger.setAttribute("aria-expanded", "false");

          showToast("Profile saved!");
        } catch (err) {
          showToast(err?.message || "Could not save profile");
        } finally {
          if (saveBtn) saveBtn.disabled = false;
        }
      });
    }

    // Header auth button -> Login Gate (guest) or flush/sign out to Login Gate (signed in)
    const logoutBtn = $("ekProfLogout");
    if (logoutBtn) {
      logoutBtn.addEventListener("click", async () => {
        const user = window.taskoraCloud?.getUser?.();
        if (!user) {
          window.__ekPendingProfileAfterLogin = true;
          window.dispatchEvent(new Event("taskora-open-login"));
          return;
        }
        logoutBtn.disabled = true;
        try {
          if (window.taskoraCloud?.logout) {
            await window.taskoraCloud.logout();
          } else {
            const legacyLogout = $("logoutButton");
            if (legacyLogout) {
              legacyLogout.click();
            } else {
              window.__ekPendingProfileAfterLogin = true;
              window.dispatchEvent(new Event("taskora-open-login"));
            }
          }
        } catch (err) {
          console.error("EKAVRIT profile logout failed:", err);
          showToast(err?.message || "Logout failed. Check connection and retry.");
        } finally {
          logoutBtn.disabled = false;
        }
      });
    }

    renderThemeGrid();
    refreshProfile();
  }

  function renderThemeGrid() {
    const grid = $("ekThemeGrid");
    const activeNameEl = $("ekActiveThemeName");
    if (!grid) return;

    const themes = getThemes();
    const activeId = activeThemeId();
    const activeObj = themes.find((t) => t.id === activeId) || themes[0];
    if (activeNameEl && activeObj) activeNameEl.textContent = activeObj.name;

    grid.innerHTML = themes.map((t) => {
      const dots = t.swatches
        .map((c) => `<span class="ep-tri-dot" style="background:${c};"></span>`)
        .join("");
      const isActive = t.id === activeId;
      return `<button type="button" class="ep-theme-tile${isActive ? " active" : ""}" data-ep-theme="${t.id}" aria-pressed="${isActive}">
        <span class="ep-theme-tile-top">
          <span class="ep-tri-swatches" aria-hidden="true">${dots}</span>
          <span class="ep-theme-check" aria-hidden="true">${CHECK_SVG}</span>
        </span>
        <span class="ep-theme-name">${t.name}</span>
      </button>`;
    }).join("");

    grid.querySelectorAll(".ep-theme-tile").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextId = btn.dataset.epTheme;
        if (!nextId) return;
        if (window.taskoraSetTheme) {
          window.taskoraSetTheme(nextId, true);
        } else {
          document.documentElement.setAttribute("data-theme", nextId);
          localStorage.setItem("taskora_theme", nextId);
        }
        renderThemeGrid();
        const found = themes.find((t) => t.id === nextId);
        showToast("Theme: " + (found ? found.name : nextId));
      });
    });
  }

  function refreshProfile() {
    buildProfilePanel();
    const st = readState();
    const meta = st.profileMeta && typeof st.profileMeta === "object" ? st.profileMeta : {};
    const user = window.taskoraCloud?.getUser?.() || null;

    const resolvedName = (
      user?.displayName ||
      meta.name ||
      (user?.email ? user.email.split("@")[0] : "") ||
      "EKAVRIT Student"
    ).trim();

    const resolvedGmail = (meta.gmail || user?.email || "").trim();
    const studentClass = String(meta.studentClass || "").trim();
    const age = String(meta.age || "").trim();

    const avatarEl = $("ekProfAvatar");
    const nameEl = $("ekProfName");
    const metaEl = $("ekProfMeta");
    const logoutBtn = $("ekProfLogout");

    if (avatarEl) avatarEl.textContent = (resolvedName.charAt(0) || "S").toUpperCase();
    if (nameEl) nameEl.textContent = resolvedName;

    if (logoutBtn) {
      const label = user ? "Logout" : "Login";
      const span = logoutBtn.querySelector("span");
      if (span) span.textContent = label;
      logoutBtn.setAttribute("aria-label", label);
    }

    // Privacy rule: NEVER display Gmail in top Profile header
    const parts = [];
    if (studentClass) parts.push(studentClass);
    if (age) parts.push(age + " yrs");
    if (metaEl) metaEl.textContent = parts.length ? parts.join(" • ") : (user ? "Student Profile" : "Guest Mode");

    // Populate editable inputs inside Edit Your Profile ↓ drawer (Gmail visible here)
    const editName = $("ekEditName");
    const editGmail = $("ekEditGmail");
    const editClass = $("ekEditClass");
    const editAge = $("ekEditAge");
    if (editName && document.activeElement !== editName) editName.value = resolvedName === "EKAVRIT Student" ? "" : resolvedName;
    if (editGmail && document.activeElement !== editGmail) editGmail.value = resolvedGmail;
    if (editClass && document.activeElement !== editClass) editClass.value = studentClass;
    if (editAge && document.activeElement !== editAge) editAge.value = age;

    renderThemeGrid();
  }

  // Profile remains accessible in guest mode; authentication is only needed for cloud sync.
  function enforceLoginGate() {
    const panel = $("profilePanel");
    if (!panel || !panel.classList.contains("active")) return;
    refreshProfile();
  }

  window.ekProfileRefresh = refreshProfile;

  function boot() {
    buildProfilePanel();
    const panel = $("profilePanel");
    if (panel) {
      new MutationObserver(() => {
        if (panel.classList.contains("active")) enforceLoginGate();
      }).observe(panel, { attributes: true, attributeFilter: ["class"] });
    }
    window.addEventListener("taskora-theme-changed", renderThemeGrid);
    window.addEventListener("taskora-cloud-loaded", refreshProfile);
    window.addEventListener("taskora-auth-state", refreshProfile);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
