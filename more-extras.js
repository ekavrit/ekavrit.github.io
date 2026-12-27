/* ============================================================================
   EKAVRIT — Songfy ("Vinyl Studio"), Tic-Tac-Toe ("Neon Arcade"),
             Motivation ("Spotlight Aura — Today + Yesterday Only")
   Reuses the real bundled Songfy MP3 <audio> elements, existing Back buttons,
   and window.taskoraMotivation bridge (quotes, favs, cloud sync).
   Zero preview switchers, zero theme bars, zero test buttons.
   ============================================================================ */
(() => {
  "use strict";

  const SVG_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
  const SVG_PLAY = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg>';
  const SVG_PAUSE = '<svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="6" y="4" width="4" height="16" rx="1"/><rect x="14" y="4" width="4" height="16" rx="1"/></svg>';
  const SVG_LOOP = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/></svg>';
  const SVG_PREV = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="19 20 9 12 19 4 19 20"/><rect x="5" y="4" width="2.5" height="16" rx="1"/></svg>';
  const SVG_NEXT = '<svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="5 4 15 12 5 20 5 4"/><rect x="16.5" y="4" width="2.5" height="16" rx="1"/></svg>';
  const SVG_SHARE = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="7" y1="17" x2="17" y2="7"/><polyline points="7 7 17 7 17 17"/></svg>';

  const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const pad2 = (n) => String(n).padStart(2, "0");
  const fmtTime = (sec) => (!Number.isFinite(sec) || sec < 0) ? "--:--" : `${pad2(Math.floor(sec / 60))}:${pad2(Math.floor(sec % 60))}`;
  const fmtDate = (dt) => new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "long" }).format(dt);
  const dateKey = (dt) => `${dt.getFullYear()}-${pad2(dt.getMonth() + 1)}-${pad2(dt.getDate())}`;

  let toastEl = null;
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "ekExtrasToast";
      toastEl.className = "ek-extras-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      toastEl.innerHTML = '<span class="mx-toast-dot" aria-hidden="true"></span><span class="mx-toast-msg"></span>';
      document.body.appendChild(toastEl);
    }
    toastEl.querySelector(".mx-toast-msg").textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function backToMore(panel) {
    const legacyBack = panel?.querySelector(":scope > .sub-back, :scope > [data-back], :scope > [data-screen-back]");
    if (legacyBack && typeof legacyBack.click === "function") {
      legacyBack.click();
      return;
    }
    const moreBtn = document.querySelector('.nav-item[data-nav="moreView"]');
    if (moreBtn) moreBtn.click();
  }

  /* ==========================================================================
     1. SONGFY — "VINYL STUDIO" (drives existing bundled MP3 <audio> nodes)
     ========================================================================== */
  function buildSongfy() {
    const panel = document.getElementById("songfyPanel");
    if (!panel || panel.dataset.ekSongfyReady === "1") return;
    panel.dataset.ekSongfyReady = "1";
    panel.classList.add("ek-songfy-view");

    // Collect existing <audio> nodes created by songfy.js (never duplicate MP3 streams)
    const rows = [...panel.querySelectorAll(".songfy-row")];
    const tracks = rows.length
      ? rows.map((row) => ({
          title: row.dataset.title || row.querySelector(".songfy-title")?.textContent?.trim() || "Track",
          artist: row.querySelector(".songfy-artist")?.textContent?.trim() || "",
          audio: row.querySelector("audio")
        }))
      : [
          { title: "Mind Journey", artist: "The_Mountain", file: "songs/mind-journey.mp3" },
          { title: "Relax Your Mind", artist: "RodrigoLCIR", file: "songs/relax-your-mind.mp3" },
          { title: "Clear Your Mind", artist: "Peter de Leeuw", file: "songs/clear-your-mind.mp3" }
        ].map((t) => {
          const a = document.createElement("audio");
          a.preload = "metadata";
          a.src = t.file;
          a.setAttribute("aria-hidden", "true");
          a.tabIndex = -1;
          panel.appendChild(a);
          return { title: t.title, artist: t.artist, audio: a };
        });

    let idx = 0;
    let loopOn = false;
    let errorMsg = "";

    const shell = document.createElement("div");
    shell.className = "mx-shell";
    shell.innerHTML = `
      <div class="mx-top-row">
        <button type="button" class="mx-back-pill" id="ekSfBack">${SVG_BACK}<span>Back</span></button>
      </div>
      <p class="mx-eyebrow">STUDY AUDIO</p>
      <h1 class="mx-title">Songfy</h1>
      <p class="mx-sub">Three peaceful tracks for your study time.</p>

      <div class="sf-vinyl-deck">
        <div class="sf-turntable-wrap">
          <div class="sf-platter">
            <div class="sf-disc" id="ekSfDisc">
              <div class="sf-center-label">
                <span class="sf-lbl-title" id="ekSfLblTitle">Mind Journey</span>
                <div class="sf-spindle" aria-hidden="true"></div>
                <span class="sf-lbl-artist" id="ekSfLblArtist">The_Mountain</span>
              </div>
            </div>
          </div>
          <div class="sf-tonearm" id="ekSfTonearm" aria-hidden="true">
            <div class="sf-arm-pivot"></div>
            <div class="sf-arm-rod"></div>
            <div class="sf-arm-cartridge"></div>
          </div>
        </div>

        <div class="sf-now-meta">
          <div class="sf-now-title" id="ekSfNowTitle">Mind Journey</div>
          <div class="sf-now-artist" id="ekSfNowArtist">The_Mountain</div>
        </div>

        <p class="sf-error" id="ekSfError" role="status" aria-live="polite" hidden></p>

        <div class="sf-scrubber-box">
          <input type="range" class="sf-slider" id="ekSfSlider" min="0" max="1000" step="1" value="0" aria-label="Seek track">
          <div class="sf-time-row">
            <span class="sf-time-chip" id="ekSfElapsed">00:00</span>
            <span class="sf-time-chip total" id="ekSfTotal">--:--</span>
          </div>
        </div>

        <div class="sf-transport">
          <button type="button" class="sf-ctrl-btn" id="ekSfLoop" title="Loop track" aria-label="Loop track" aria-pressed="false">${SVG_LOOP}</button>
          <button type="button" class="sf-ctrl-btn" id="ekSfPrev" title="Previous track" aria-label="Previous track">${SVG_PREV}</button>
          <button type="button" class="sf-play-main" id="ekSfPlay" title="Play or Pause" aria-label="Play" aria-pressed="false">${SVG_PLAY}</button>
          <button type="button" class="sf-ctrl-btn" id="ekSfNext" title="Next track" aria-label="Next track">${SVG_NEXT}</button>
        </div>
      </div>

      <div class="sf-crate" id="ekSfCrate"></div>
      <p class="sf-attribution">Music by The_Mountain, RodrigoLCIR and Peter de Leeuw via Pixabay</p>
    `;
    panel.appendChild(shell);

    const disc = shell.querySelector("#ekSfDisc");
    const tonearm = shell.querySelector("#ekSfTonearm");
    const lblTitle = shell.querySelector("#ekSfLblTitle");
    const lblArtist = shell.querySelector("#ekSfLblArtist");
    const nowTitle = shell.querySelector("#ekSfNowTitle");
    const nowArtist = shell.querySelector("#ekSfNowArtist");
    const errEl = shell.querySelector("#ekSfError");
    const slider = shell.querySelector("#ekSfSlider");
    const elapsedEl = shell.querySelector("#ekSfElapsed");
    const totalEl = shell.querySelector("#ekSfTotal");
    const loopBtn = shell.querySelector("#ekSfLoop");
    const playBtn = shell.querySelector("#ekSfPlay");
    const crateEl = shell.querySelector("#ekSfCrate");

    function activeAudio() {
      return tracks[idx]?.audio || null;
    }

    function isPlaying(a) {
      return !!(a && !a.paused && !a.ended);
    }

    function pauseOthers(keepAudio) {
      tracks.forEach((t) => {
        if (t.audio && t.audio !== keepAudio && !t.audio.paused) {
          t.audio.pause();
        }
      });
    }

    function updateScrubber() {
      const a = activeAudio();
      const cur = a && Number.isFinite(a.currentTime) ? a.currentTime : 0;
      const dur = a && Number.isFinite(a.duration) && a.duration > 0 ? a.duration : 0;
      const pct = dur > 0 ? Math.min(100, Math.max(0, (cur / dur) * 100)) : 0;
      slider.value = dur > 0 ? String(Math.round(pct * 10)) : "0";
      slider.style.background = `linear-gradient(90deg, var(--mx-accent) ${pct}%, rgba(128,128,128,0.28) ${pct}%)`;
      elapsedEl.textContent = fmtTime(cur);
      totalEl.textContent = dur > 0 ? fmtTime(dur) : "--:--";
    }

    function syncUI() {
      const tr = tracks[idx];
      const a = activeAudio();
      const playing = isPlaying(a);

      lblTitle.textContent = tr.title;
      lblArtist.textContent = tr.artist;
      nowTitle.textContent = tr.title;
      nowArtist.textContent = tr.artist;

      disc.classList.toggle("is-playing", playing);
      tonearm.classList.toggle("is-playing", playing);
      playBtn.innerHTML = playing ? SVG_PAUSE : SVG_PLAY;
      playBtn.setAttribute("aria-label", (playing ? "Pause " : "Play ") + tr.title);
      playBtn.setAttribute("aria-pressed", String(playing));

      loopBtn.classList.toggle("is-active", loopOn);
      loopBtn.setAttribute("aria-pressed", String(loopOn));

      errEl.textContent = errorMsg;
      errEl.hidden = !errorMsg;

      updateScrubber();

      crateEl.innerHTML = tracks.map((t, i) => {
        const dur = t.audio && Number.isFinite(t.audio.duration) && t.audio.duration > 0 ? fmtTime(t.audio.duration) : "--:--";
        const isAct = i === idx;
        return `
          <button type="button" class="sf-crate-row ${isAct ? "active" : ""}" data-i="${i}">
            <div class="sf-crate-left">
              <span class="sf-crate-idx">
                ${isAct ? `<span class="sf-eq ${playing ? "" : "paused"}" aria-hidden="true"><span></span><span></span><span></span></span>` : `0${i + 1}`}
              </span>
              <div>
                <div class="sf-crate-title">${esc(t.title)}</div>
                <div class="sf-crate-artist">${esc(t.artist)}</div>
              </div>
            </div>
            <span class="sf-crate-dur">${dur}</span>
          </button>`;
      }).join("");

      crateEl.querySelectorAll(".sf-crate-row").forEach((btn) => {
        btn.addEventListener("click", () => {
          selectTrack(Number(btn.dataset.i), true);
        });
      });
    }

    async function playActive() {
      const a = activeAudio();
      if (!a) return;
      pauseOthers(a);
      a.loop = loopOn;
      errorMsg = "";
      try {
        await a.play();
      } catch {
        errorMsg = "Audio file could not play. Check the songs folder.";
      }
      syncUI();
    }

    function selectTrack(nextIdx, autoPlay) {
      const prev = activeAudio();
      const wasPlaying = isPlaying(prev);
      if (prev && nextIdx !== idx) {
        prev.pause();
        try { prev.currentTime = 0; } catch {}
      }
      idx = (nextIdx + tracks.length) % tracks.length;
      errorMsg = "";
      const a = activeAudio();
      if (a) a.loop = loopOn;
      if (autoPlay || wasPlaying) {
        playActive();
      } else {
        syncUI();
      }
    }

    tracks.forEach((tr, i) => {
      const a = tr.audio;
      if (!a) return;
      a.addEventListener("play", () => {
        idx = i;
        errorMsg = "";
        a.loop = loopOn;
        pauseOthers(a);
        syncUI();
      });
      a.addEventListener("pause", () => {
        if (i === idx) syncUI();
      });
      a.addEventListener("timeupdate", () => {
        if (i === idx) updateScrubber();
      });
      a.addEventListener("loadedmetadata", syncUI);
      a.addEventListener("durationchange", syncUI);
      a.addEventListener("ended", () => {
        if (i !== idx) return;
        if (loopOn) {
          a.currentTime = 0;
          playActive();
        } else {
          selectTrack(idx + 1, true);
        }
      });
      a.addEventListener("error", () => {
        if (i === idx) {
          errorMsg = "Song file not found. Please check the songs folder.";
          syncUI();
        }
      });
    });

    shell.querySelector("#ekSfBack").addEventListener("click", () => backToMore(panel));
    playBtn.addEventListener("click", () => {
      const a = activeAudio();
      if (!a) return;
      if (isPlaying(a)) {
        a.pause();
        syncUI();
      } else {
        playActive();
      }
    });
    shell.querySelector("#ekSfPrev").addEventListener("click", () => selectTrack(idx - 1, false));
    shell.querySelector("#ekSfNext").addEventListener("click", () => selectTrack(idx + 1, false));
    loopBtn.addEventListener("click", () => {
      loopOn = !loopOn;
      tracks.forEach((t) => { if (t.audio) t.audio.loop = loopOn; });
      syncUI();
      showToast(loopOn ? "Loop enabled" : "Loop off");
    });
    slider.addEventListener("input", () => {
      const a = activeAudio();
      if (!a || !Number.isFinite(a.duration) || a.duration <= 0) return;
      a.currentTime = (Number(slider.value) / 1000) * a.duration;
      updateScrubber();
    });

    syncUI();
  }

  /* ==========================================================================
     2. TIC-TAC-TOE — "NEON ARCADE" (SVG Win Line + Web Audio SFX + Speech)
     ========================================================================== */
  function buildTicTacToe() {
    const panel = document.getElementById("gamePanel");
    if (!panel || panel.dataset.ekTttReady === "1") return;
    panel.dataset.ekTttReady = "1";
    panel.classList.add("ek-ttt-view");

    const SCORES_KEY = "ek_ttt_scores_v1";
    const VOICE_KEY = "ek_ttt_voice_v1";

    const WIN_LINES = [
      { cells: [0, 1, 2], x1: 18, y1: 50, x2: 282, y2: 50 },
      { cells: [3, 4, 5], x1: 18, y1: 150, x2: 282, y2: 150 },
      { cells: [6, 7, 8], x1: 18, y1: 250, x2: 282, y2: 250 },
      { cells: [0, 3, 6], x1: 50, y1: 18, x2: 50, y2: 282 },
      { cells: [1, 4, 7], x1: 150, y1: 18, x2: 150, y2: 282 },
      { cells: [2, 5, 8], x1: 250, y1: 18, x2: 250, y2: 282 },
      { cells: [0, 4, 8], x1: 24, y1: 24, x2: 276, y2: 276 },
      { cells: [2, 4, 6], x1: 276, y1: 24, x2: 24, y2: 276 }
    ];

    let scores = (() => {
      try {
        const s = JSON.parse(localStorage.getItem(SCORES_KEY) || "{}");
        return { X: Number(s.X) || 0, D: Number(s.D) || 0, O: Number(s.O) || 0 };
      } catch {
        return { X: 0, D: 0, O: 0 };
      }
    })();

    let voiceOn = (() => {
      try { return localStorage.getItem(VOICE_KEY) !== "0"; } catch { return true; }
    })();

    let board = Array(9).fill("");
    let turn = "X";
    let winner = null;
    let winLine = null;
    let audioCtx = null;

    function getAudioCtx() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
      return audioCtx;
    }

    function playTapTone(player) {
      if (!voiceOn) return;
      try {
        const ctx = getAudioCtx();
        if (!ctx) return;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = "sine";
        osc.frequency.setValueAtTime(player === "X" ? 560 : 420, ctx.currentTime);
        gain.gain.setValueAtTime(0.08, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.08);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.09);
      } catch {}
    }

    function announceOutcome(result) {
      if (!voiceOn) return;
      try {
        const ctx = getAudioCtx();
        if (ctx) {
          const notes = result === "DRAW" ? [349.23, 311.13] : [523.25, 659.25, 783.99];
          notes.forEach((freq, i) => {
            const osc = ctx.createOscillator();
            const gain = ctx.createGain();
            osc.type = "triangle";
            const t = ctx.currentTime + i * 0.12;
            osc.frequency.setValueAtTime(freq, t);
            gain.gain.setValueAtTime(0.001, t);
            gain.gain.exponentialRampToValueAtTime(0.12, t + 0.02);
            gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.34);
            osc.connect(gain);
            gain.connect(ctx.destination);
            osc.start(t);
            osc.stop(t + 0.36);
          });
        }
        if ("speechSynthesis" in window) {
          window.speechSynthesis.cancel();
          const phrase = result === "X"
            ? "Player X, won the match"
            : (result === "O" ? "Player O, won the match" : "It's a draw");
          const utt = new SpeechSynthesisUtterance(phrase);
          utt.rate = 0.96;
          window.speechSynthesis.speak(utt);
        }
      } catch {}
    }

    function saveScores() {
      try { localStorage.setItem(SCORES_KEY, JSON.stringify(scores)); } catch {}
    }

    const shell = document.createElement("div");
    shell.className = "mx-shell";
    shell.innerHTML = `
      <div class="mx-top-row">
        <button type="button" class="mx-back-pill" id="ekTttBack">${SVG_BACK}<span>Back to More</span></button>
        <button type="button" class="ttt-voice-pill ${voiceOn ? "" : "muted"}" id="ekTttVoice" aria-pressed="${voiceOn}">${voiceOn ? "🔊 Voice ON" : "🔇 Muted"}</button>
      </div>
      <p class="mx-eyebrow">PLAY A LITTLE</p>
      <h1 class="mx-title">Tic-Tac-Toe</h1>

      <div class="ttt-scoreboard">
        <div class="ttt-score-card is-x">
          <span class="ttt-badge bx">Player X</span>
          <div class="ttt-score-num" id="ekTttScoreX">0</div>
        </div>
        <div class="ttt-score-card">
          <span class="ttt-badge bd">Draws</span>
          <div class="ttt-score-num" id="ekTttScoreD">0</div>
        </div>
        <div class="ttt-score-card is-o">
          <span class="ttt-badge bo">Player O</span>
          <div class="ttt-score-num" id="ekTttScoreO">0</div>
        </div>
      </div>

      <div class="ttt-turn-banner" id="ekTttBanner">Player X Turn</div>

      <div class="ttt-cabinet">
        <div class="ttt-grid" id="ekTttGrid"></div>
        <svg class="ttt-win-svg" id="ekTttWinSvg" viewBox="0 0 300 300" aria-hidden="true"></svg>
      </div>

      <div class="ttt-actions">
        <button type="button" class="ttt-btn-primary" id="ekTttNew">New Game</button>
        <button type="button" class="ttt-btn-secondary" id="ekTttReset">Reset Scores</button>
      </div>
    `;
    panel.appendChild(shell);

    const scoreXEl = shell.querySelector("#ekTttScoreX");
    const scoreDEl = shell.querySelector("#ekTttScoreD");
    const scoreOEl = shell.querySelector("#ekTttScoreO");
    const bannerEl = shell.querySelector("#ekTttBanner");
    const gridEl = shell.querySelector("#ekTttGrid");
    const winSvgEl = shell.querySelector("#ekTttWinSvg");
    const voiceBtn = shell.querySelector("#ekTttVoice");

    function renderTTT() {
      scoreXEl.textContent = String(scores.X);
      scoreDEl.textContent = String(scores.D);
      scoreOEl.textContent = String(scores.O);

      bannerEl.className = "ttt-turn-banner";
      if (winner === "X") {
        bannerEl.textContent = "Player X Won!";
        bannerEl.classList.add("win-x");
      } else if (winner === "O") {
        bannerEl.textContent = "Player O Won!";
        bannerEl.classList.add("win-o");
      } else if (winner === "DRAW") {
        bannerEl.textContent = "It's a Draw!";
        bannerEl.classList.add("draw");
      } else {
        bannerEl.textContent = `Player ${turn} Turn`;
      }

      gridEl.innerHTML = board.map((cell, i) => `
        <button type="button" class="ttt-cell ${cell === "X" ? "is-x" : (cell === "O" ? "is-o" : "")}"
          data-idx="${i}" ${cell || winner ? "disabled" : ""} aria-label="Cell ${i + 1}${cell ? ": " + cell : ""}">
          ${cell ? `<span>${cell}</span>` : ""}
        </button>
      `).join("");

      gridEl.querySelectorAll(".ttt-cell").forEach((btn) => {
        btn.addEventListener("click", () => {
          const i = Number(btn.dataset.idx);
          if (board[i] || winner) return;
          board[i] = turn;
          playTapTone(turn);

          let matched = null;
          for (const line of WIN_LINES) {
            const [a, b, c] = line.cells;
            if (board[a] && board[a] === board[b] && board[a] === board[c]) {
              matched = line;
              break;
            }
          }
          if (matched) {
            winner = turn;
            winLine = matched;
            scores[turn]++;
            saveScores();
            announceOutcome(turn);
          } else if (board.every(Boolean)) {
            winner = "DRAW";
            scores.D++;
            saveScores();
            announceOutcome("DRAW");
          } else {
            turn = turn === "X" ? "O" : "X";
          }
          renderTTT();
        });
      });

      if (winLine) {
        const strokeCol = winner === "X" ? "#FACC15" : "#FFFFFF";
        winSvgEl.innerHTML = `<line id="ekTttWinLine" class="ttt-win-stroke" x1="${winLine.x1}" y1="${winLine.y1}" x2="${winLine.x2}" y2="${winLine.y2}" stroke="${strokeCol}" style="filter:drop-shadow(0 0 8px ${strokeCol});"/>`;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const lineEl = winSvgEl.querySelector("#ekTttWinLine");
            if (lineEl) lineEl.classList.add("animate");
          });
        });
      } else {
        winSvgEl.innerHTML = "";
      }
    }

    shell.querySelector("#ekTttBack").addEventListener("click", () => backToMore(panel));
    voiceBtn.addEventListener("click", () => {
      voiceOn = !voiceOn;
      try { localStorage.setItem(VOICE_KEY, voiceOn ? "1" : "0"); } catch {}
      voiceBtn.classList.toggle("muted", !voiceOn);
      voiceBtn.setAttribute("aria-pressed", String(voiceOn));
      voiceBtn.textContent = voiceOn ? "🔊 Voice ON" : "🔇 Muted";
      if (!voiceOn && "speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
    });
    shell.querySelector("#ekTttNew").addEventListener("click", () => {
      board = Array(9).fill("");
      turn = "X";
      winner = null;
      winLine = null;
      renderTTT();
    });
    shell.querySelector("#ekTttReset").addEventListener("click", () => {
      scores = { X: 0, D: 0, O: 0 };
      saveScores();
      board = Array(9).fill("");
      turn = "X";
      winner = null;
      winLine = null;
      renderTTT();
      showToast("Scores reset");
    });

    renderTTT();
  }

  /* ==========================================================================
     3. MOTIVATION — "SPOTLIGHT AURA" (TODAY + STRICTLY YESTERDAY ONLY)
     ========================================================================== */
  function buildMotivation() {
    const panel = document.getElementById("motivationPanel");
    if (!panel || panel.dataset.ekMotReady === "1") return;
    panel.dataset.ekMotReady = "1";
    panel.classList.add("ek-motivation-view");

    const FALLBACK_QUOTES = [
      { text: "Dream, dream, dream. Dreams transform into thoughts and thoughts result in action.", author: "A. P. J. Abdul Kalam", role: "Scientist, teacher and President of India" },
      { text: "The future belongs to those who believe in the beauty of their dreams.", author: "Eleanor Roosevelt", role: "Writer and former First Lady" },
      { text: "It always seems impossible until it’s done.", author: "Nelson Mandela", role: "Anti-apartheid leader and President" },
      { text: "The secret of getting ahead is getting started.", author: "Mark Twain", role: "Writer and humourist" },
      { text: "You are never too old to set another goal or to dream a new dream.", author: "C. S. Lewis", role: "Writer and scholar" },
      { text: "Great things are done by a series of small things brought together.", author: "Vincent van Gogh", role: "Artist and painter" },
      { text: "Learning never exhausts the mind.", author: "Leonardo da Vinci", role: "Artist, inventor and thinker" }
    ];

    const shell = document.createElement("div");
    shell.className = "mx-shell";
    shell.innerHTML = `
      <div class="mx-top-row">
        <button type="button" class="mx-back-pill" id="ekMotBack">${SVG_BACK}<span>Back</span></button>
        <span class="mot-date-pill" id="ekMotTodayDate"></span>
      </div>
      <p class="mx-eyebrow">DAILY SPARK</p>
      <h1 class="mx-title">Motivation</h1>
      <div id="ekMotHost"></div>
    `;
    panel.appendChild(shell);

    const dateEl = shell.querySelector("#ekMotTodayDate");
    const hostEl = shell.querySelector("#ekMotHost");
    let lastRenderedKey = "";

    function getQuotesList() {
      const list = window.taskoraMotivation?.getQuotes?.();
      return Array.isArray(list) && list.length >= 2 ? list : FALLBACK_QUOTES;
    }

    function copyQuote(text) {
      if (navigator.share) {
        navigator.share({ text }).catch(() => {});
        return;
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text)
          .then(() => showToast("Quote copied!"))
          .catch(() => fallbackCopy(text));
        return;
      }
      fallbackCopy(text);
    }

    function fallbackCopy(text) {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand("copy");
        showToast("Quote copied!");
      } catch {
        showToast("Copy unavailable");
      }
      document.body.removeChild(ta);
    }

    function renderMotivation() {
      const quotes = getQuotesList();
      const now = new Date();
      const yestDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
      const localDayNum = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);
      const todayIdx = ((localDayNum % quotes.length) + quotes.length) % quotes.length;
      const yestIdx = (todayIdx - 1 + quotes.length) % quotes.length;

      const todayQ = quotes[todayIdx];
      const yestKey = dateKey(yestDate);
      const hist = window.taskoraMotivation?.getHistory?.() || [];
      const histYest = hist.find((x) => x && x.date === yestKey && x.quote && x.quote !== todayQ.text);
      const yestQ = histYest
        ? { text: histYest.quote, author: histYest.author || "", role: histYest.bio || "" }
        : quotes[yestIdx];

      const liked = !!window.taskoraMotivation?.isFav?.(todayQ.text);
      dateEl.textContent = fmtDate(now);
      lastRenderedKey = dateKey(now);

      hostEl.innerHTML = `
        <article class="mot-spotlight-card mot-fade-in">
          <div class="mot-spotlight-beam" aria-hidden="true"></div>
          <div class="mot-giant-mark" aria-hidden="true">“</div>
          <div class="mot-spotlight-inner">
            <span class="mot-today-badge">TODAY'S MOTIVATION</span>
            <p class="mot-hero-quote">“${esc(todayQ.text)}”</p>
            <div class="mot-hero-author">${esc(todayQ.author)}</div>
            <div class="mot-hero-role">${esc(todayQ.role || "")}</div>
            <div class="mot-btn-row">
              <button type="button" class="mot-action-btn ${liked ? "liked" : ""}" id="ekMotLike" aria-label="${liked ? "Unlike quote" : "Like quote"}" aria-pressed="${liked}">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="${liked ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"/></svg>
              </button>
              <button type="button" class="mot-action-btn" id="ekMotShare" aria-label="Copy or share quote">${SVG_SHARE}</button>
            </div>
          </div>
        </article>

        <div class="mot-yest-head">
          <span class="mot-yest-title">Yesterday</span>
          <span class="mot-yest-date">${esc(fmtDate(yestDate))}</span>
        </div>

        <article class="mot-yest-card mot-fade-in">
          <p class="mot-yest-quote">“${esc(yestQ.text)}”</p>
          <div class="mot-yest-author">— ${esc(yestQ.author)}</div>
        </article>
      `;

      hostEl.querySelector("#ekMotLike").addEventListener("click", () => {
        if (window.taskoraMotivation?.toggleFav) {
          const nowLiked = window.taskoraMotivation.toggleFav(todayQ);
          showToast(nowLiked ? "Saved to liked quotes!" : "Removed from liked");
        }
        renderMotivation();
      });

      hostEl.querySelector("#ekMotShare").addEventListener("click", () => {
        copyQuote(`“${todayQ.text}” — ${todayQ.author}`);
      });
    }

    shell.querySelector("#ekMotBack").addEventListener("click", () => {
      if (window.taskoraMotivation?.goBack) window.taskoraMotivation.goBack();
      else backToMore(panel);
    });

    window.addEventListener("taskora-motivation-changed", renderMotivation);
    document.addEventListener("visibilitychange", () => {
      if (!document.hidden && dateKey(new Date()) !== lastRenderedKey) renderMotivation();
    });

    renderMotivation();
  }

  function init() {
    buildSongfy();
    // #gamePanel is now owned by play-zone.js (6-in-1 Play Zone Hub).
    buildMotivation();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
