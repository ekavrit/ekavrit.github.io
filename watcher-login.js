/* ============================================================================
   EKAVRIT — Watcher Core Anu AI Mascot (Passive UI Layer Only)
   Attaches strictly non-blocking UI listeners alongside existing auth handlers.
   Does NOT touch Firebase Auth calls, validation, redirects, or form submits.
   ============================================================================ */
(() => {
  "use strict";

  const EYE_OPEN_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/></svg>';
  const EYE_OFF_SVG = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/></svg>';

  const PROGRESS_TEXT_RE = /start ho raha|wait ho raha|complete ho raha|khul raha|reset link email/i;
  const SUCCESS_TEXT_RE = /login successful|account load ho raha/i;

  function attachToGate(gate) {
    if (!gate || gate.dataset.ekWatcherReady === "1") return;
    const stage = gate.querySelector("#ekMascotStage");
    const core = gate.querySelector("#ekMascotCore");
    const eyeLeft = gate.querySelector("#ekEyeLeft");
    const eyeRight = gate.querySelector("#ekEyeRight");
    const statusPill = gate.querySelector("#ekMascotStatus");
    const statusText = gate.querySelector("#ekMascotStatusText");
    const nameInput = gate.querySelector("#authName");
    const emailInput = gate.querySelector("#authEmail");
    const pwdInput = gate.querySelector("#authPassword");
    const pwdToggle = gate.querySelector("#ekPwdToggle");
    const submitBtn = gate.querySelector("#authSubmit");
    const googleBtn = gate.querySelector("#googleLogin");
    const guestBtn = gate.querySelector("#guestLogin");
    const errorEl = gate.querySelector("#authError");

    if (!stage || !core || !eyeLeft || !eyeRight) return;
    gate.dataset.ekWatcherReady = "1";

    let blinkTimer = null;
    let errorTimer = null;
    let blurTimer = null;
    let isPasswordFocused = false;
    let isCelebrating = false;
    let pokeIdx = 0;
    const pokeMsgs = [
      "Anu AI • Blink!",
      "Anu AI • Watching your flow",
      "Anu AI • Ready"
    ];

    function isVisible() {
      return !gate.hidden;
    }

    function setStatus(label, mode = "default") {
      if (!statusText || !statusPill) return;
      statusText.textContent = label;
      statusPill.classList.remove("is-privacy", "is-error");
      if (mode === "privacy") statusPill.classList.add("is-privacy");
      if (mode === "error") statusPill.classList.add("is-error");
    }

    function setPupils(x, y) {
      eyeLeft.style.setProperty("--ek-px", x + "px");
      eyeLeft.style.setProperty("--ek-py", y + "px");
      eyeRight.style.setProperty("--ek-px", x + "px");
      eyeRight.style.setProperty("--ek-py", y + "px");
    }

    function triggerBlink(doubleBlink = false) {
      if (!isVisible() || isPasswordFocused || isCelebrating) return;
      stage.classList.add("is-blinking");
      setTimeout(() => {
        stage.classList.remove("is-blinking");
        if (doubleBlink && isVisible() && !isPasswordFocused && !isCelebrating) {
          setTimeout(() => {
            if (!isVisible() || isPasswordFocused || isCelebrating) return;
            stage.classList.add("is-blinking");
            setTimeout(() => stage.classList.remove("is-blinking"), 130);
          }, 125);
        }
      }, 135);
    }

    function stopBlinkLoop() {
      clearTimeout(blinkTimer);
      blinkTimer = null;
      stage.classList.remove("is-blinking");
    }

    function scheduleNextBlink() {
      stopBlinkLoop();
      if (!isVisible()) return;
      const delay = 2500 + Math.random() * 2500;
      blinkTimer = setTimeout(() => {
        if (!isVisible()) { stopBlinkLoop(); return; }
        triggerBlink(Math.random() < 0.25);
        scheduleNextBlink();
      }, delay);
    }

    function syncVisibility() {
      if (isVisible()) {
        isCelebrating = false;
        stage.classList.remove("celebrating", "error-mode", "is-loading");
        updatePasswordState();
        scheduleNextBlink();
      } else {
        stopBlinkLoop();
        clearTimeout(errorTimer);
        isPasswordFocused = false;
        stage.classList.remove("privacy-mode", "peek-mode", "is-loading", "error-mode");
      }
    }

    // Tap / click mascot to blink
    function onPoke() {
      if (!isVisible() || isCelebrating) return;
      stage.classList.add("is-poked");
      setTimeout(() => stage.classList.remove("is-poked"), 220);
      if (isPasswordFocused) {
        setStatus("Anu AI • Privacy Mode", "privacy");
      } else {
        triggerBlink(Math.random() < 0.35);
        setStatus(pokeMsgs[pokeIdx % pokeMsgs.length]);
        pokeIdx++;
      }
    }
    stage.addEventListener("click", onPoke, { passive: true });
    stage.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onPoke();
      }
    });

    // Subtle pointer / touch tracking when idle
    window.addEventListener("pointermove", (e) => {
      if (!isVisible() || isPasswordFocused || isCelebrating) return;
      if (document.activeElement === nameInput || document.activeElement === emailInput) return;
      const rect = core.getBoundingClientRect();
      if (!rect.width) return;
      const dx = e.clientX - (rect.left + rect.width / 2);
      const dy = e.clientY - (rect.top + rect.height / 2);
      const angle = Math.atan2(dy, dx);
      const dist = Math.min(Math.hypot(dx, dy) / 42, 1);
      setPupils((Math.cos(angle) * 3.8 * dist).toFixed(2), (Math.sin(angle) * 2.8 * dist).toFixed(2));
    }, { passive: true });

    // Look down & track text horizontally in Name / Email
    function trackTyping(inp) {
      if (!isVisible() || isCelebrating || isPasswordFocused) return;
      const len = Math.min(String(inp.value || "").length, 24);
      const ratio = (len / 24) * 2 - 1;
      setPupils((ratio * 4.0).toFixed(2), "2.6");
      setStatus(len > 0 ? "Anu AI • Watching your flow" : "Anu AI • Ready");
    }

    [nameInput, emailInput].filter(Boolean).forEach((inp) => {
      inp.addEventListener("focus", () => {
        isPasswordFocused = false;
        stage.classList.remove("privacy-mode", "peek-mode");
        trackTyping(inp);
      }, { passive: true });
      inp.addEventListener("input", () => trackTyping(inp), { passive: true });
      inp.addEventListener("blur", () => {
        if (!isPasswordFocused && !isCelebrating) {
          setPupils(0, 0);
          setStatus("Anu AI • Ready");
        }
      }, { passive: true });
    });

    // Password privacy & playful peek mode
    function updatePasswordState() {
      if (isCelebrating) return;
      if (isPasswordFocused) {
        stage.classList.add("privacy-mode");
        if (pwdInput && pwdInput.type === "text") {
          stage.classList.add("peek-mode");
          setStatus("Anu AI • Peeking!");
        } else {
          stage.classList.remove("peek-mode");
          setStatus("Anu AI • Privacy Mode", "privacy");
        }
      } else {
        stage.classList.remove("privacy-mode", "peek-mode");
        setPupils(0, 0);
        setStatus("Anu AI • Ready");
      }
    }

    if (pwdInput) {
      pwdInput.addEventListener("focus", () => {
        clearTimeout(blurTimer);
        isPasswordFocused = true;
        updatePasswordState();
      }, { passive: true });

      pwdInput.addEventListener("blur", () => {
        clearTimeout(blurTimer);
        blurTimer = setTimeout(() => {
          if (document.activeElement !== pwdInput && document.activeElement !== pwdToggle) {
            isPasswordFocused = false;
            updatePasswordState();
          }
        }, 120);
      }, { passive: true });
    }

    if (pwdToggle && pwdInput) {
      pwdToggle.innerHTML = pwdInput.type === "text" ? EYE_OFF_SVG : EYE_OPEN_SVG;
      pwdToggle.addEventListener("click", () => {
        clearTimeout(blurTimer);
        const reveal = pwdInput.type === "password";
        pwdInput.type = reveal ? "text" : "password";
        pwdToggle.innerHTML = reveal ? EYE_OFF_SVG : EYE_OPEN_SVG;
        pwdToggle.setAttribute("aria-label", reveal ? "Hide password" : "Show password");
        pwdToggle.setAttribute("aria-pressed", String(reveal));
        if (isPasswordFocused || document.activeElement === pwdInput || document.activeElement === pwdToggle) {
          isPasswordFocused = true;
          pwdInput.focus();
        }
        updatePasswordState();
      });
    }

    // State reactions synced passively to existing auth UI states
    function triggerError() {
      if (!isVisible() || isCelebrating) return;
      clearTimeout(errorTimer);
      stage.classList.remove("privacy-mode", "peek-mode", "error-mode");
      void stage.offsetWidth;
      stage.classList.add("error-mode");
      setStatus("Check your details", "error");
      triggerBlink(true);
      errorTimer = setTimeout(() => {
        stage.classList.remove("error-mode");
        if (!isCelebrating) updatePasswordState();
      }, 1500);
    }

    function triggerCelebrate() {
      if (isCelebrating) return;
      isCelebrating = true;
      stage.classList.remove("privacy-mode", "peek-mode", "error-mode", "is-loading");
      stage.classList.add("celebrating");
      setStatus("Welcome! ✨");
    }

    function syncLoading() {
      const busy = !!(submitBtn?.disabled || googleBtn?.disabled || guestBtn?.disabled);
      stage.classList.toggle("is-loading", busy && !isCelebrating);
      if (busy && !isCelebrating && !isPasswordFocused) {
        setStatus("Signing in…");
      } else if (!busy && !isCelebrating && !stage.classList.contains("error-mode")) {
        updatePasswordState();
      }
    }

    // Observe gate visibility (pause/resume blink timer)
    new MutationObserver(syncVisibility).observe(gate, { attributes: true, attributeFilter: ["hidden"] });

    // Observe button disabled states (loading pulse/spin)
    const btnObserver = new MutationObserver(syncLoading);
    if (submitBtn) btnObserver.observe(submitBtn, { attributes: true, attributeFilter: ["disabled"] });
    if (googleBtn) btnObserver.observe(googleBtn, { attributes: true, attributeFilter: ["disabled"] });
    if (guestBtn) btnObserver.observe(guestBtn, { attributes: true, attributeFilter: ["disabled"] });

    // Observe #authError text changes (distinguish info/progress vs success vs error)
    if (errorEl) {
      new MutationObserver(() => {
        const msg = String(errorEl.textContent || "").trim();
        if (!msg) return;
        if (SUCCESS_TEXT_RE.test(msg)) triggerCelebrate();
        else if (PROGRESS_TEXT_RE.test(msg)) setStatus("Working…");
        else triggerError();
      }).observe(errorEl, { childList: true, characterData: true, subtree: true });
    }

    // React to auth success event before #authGate hides
    window.addEventListener("taskora-auth-state", (e) => {
      if (e.detail?.signedIn && isVisible()) triggerCelebrate();
    });

    syncVisibility();
  }

  function boot() {
    const existing = document.getElementById("authGate");
    if (existing) {
      attachToGate(existing);
      return;
    }
    const bodyObserver = new MutationObserver(() => {
      const gate = document.getElementById("authGate");
      if (gate) {
        attachToGate(gate);
        bodyObserver.disconnect();
      }
    });
    bodyObserver.observe(document.body, { childList: true });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
