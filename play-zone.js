/* ============================================================================
   EKAVRIT — Play Zone (6-in-1 Games Hub) inside #gamePanel
   1. Tic-Tac-Toe Pro (Neon Arcade yellow X / white O + SVG win line + Anu Bot/2P + Speech)
   2. 2048 Merge (Swipe + Arrow Keys)
   3. Memory Flip (4x4 Study Icon Pairs)
   4. Math Blitz (45s Sprint with Streak Multiplier & Double-tap Lock)
   5. Nokia 3310 Snake (Olive LCD + D-pad + Swipe + Slow/Normal/High)
   6. Pattern Pulse (4-Pad Musical Simon Memory)
   Zero preview bars, zero theme switchers, strict cleanup on exit/tab switch.
   ============================================================================ */
(() => {
  "use strict";

  const SCORES_KEY = "ekavrit_playzone_scores_v1";
  const SOUND_KEY = "ekavrit_playzone_sound_v1";

  const SVG_BACK = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>';
  const SVG_SND_ON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>';
  const SVG_SND_OFF = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>';

  const GAME_META = {
    ttt: {
      eyebrow: "STRATEGY · 1P / 2P",
      title: "Tic-Tac-Toe",
      sub: "Beat Anu Bot or play with a friend",
      howTo: "Tap any empty square to place your mark. Align 3 in a row, column, or diagonal to win."
    },
    g2048: {
      eyebrow: "SWIPE PUZZLE · LOGIC",
      title: "2048 Merge",
      sub: "Combine matching numbers to build 2048",
      howTo: "Swipe anywhere on the board (or use Arrow keys) to slide tiles. Matching numbers merge together!"
    },
    memory: {
      eyebrow: "FOCUS TRAINER · MEMORY",
      title: "Memory Flip",
      sub: "Find all 8 matching study pairs",
      howTo: "Tap two cards to reveal them. Remember positions and clear all 8 pairs in the fewest moves."
    },
    math: {
      eyebrow: "STUDENT SPRINT · 45 SEC",
      title: "Math Blitz",
      sub: "Fast mental calculation challenge",
      howTo: "Tap the right answer quickly! Build a streak for x2/x3 bonus points and +2s extra time."
    },
    snake: {
      eyebrow: "NOKIA RETRO · ARCADE",
      title: "Nokia Snake",
      sub: "Old phone classic pixel LCD snake",
      howTo: "Swipe on the LCD screen, use the D-pad, or press Arrow keys. Switch speed anytime below."
    },
    simon: {
      eyebrow: "BRAIN RECALL · AUDIO",
      title: "Pattern Pulse",
      sub: "Watch the light sequence and repeat it",
      howTo: "Press Start Sequence, watch the pads light up in order, then tap the exact same pattern to level up."
    }
  };

  function loadScores() {
    const defaults = { tttWins: 0, g2048Best: 0, memoryBest: null, mathBest: 0, snakeBest: 0, simonBest: 0, totalPlays: 0 };
    try {
      const raw = localStorage.getItem(SCORES_KEY);
      if (raw) return { ...defaults, ...JSON.parse(raw) };
    } catch {}
    return defaults;
  }

  let scores = loadScores();
  let soundEnabled = (() => {
    try { return localStorage.getItem(SOUND_KEY) !== "0"; } catch { return true; }
  })();

  let audioCtx = null;
  function getAudioCtx() {
    if (!audioCtx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (Ctx) audioCtx = new Ctx();
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    return audioCtx;
  }

  function playTone(freq, duration = 0.09, type = "sine", volume = 0.08) {
    if (!soundEnabled) return;
    try {
      const ctx = getAudioCtx();
      if (!ctx) return;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, ctx.currentTime);
      gain.gain.setValueAtTime(volume, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + duration);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + duration);
    } catch {}
  }

  function playWinChime() {
    playTone(523.25, 0.1, "triangle", 0.1);
    setTimeout(() => playTone(659.25, 0.1, "triangle", 0.1), 90);
    setTimeout(() => playTone(783.99, 0.22, "triangle", 0.11), 180);
  }

  function playFailTone() {
    playTone(210, 0.14, "sawtooth", 0.07);
    setTimeout(() => playTone(155, 0.2, "sawtooth", 0.07), 120);
  }

  function speakPhrase(phrase) {
    if (!soundEnabled || !("speechSynthesis" in window)) return;
    try {
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(phrase);
      utt.rate = 0.96;
      window.speechSynthesis.speak(utt);
    } catch {}
  }

  let toastEl = null;
  let toastTimer = null;
  function showToast(msg) {
    if (!toastEl) {
      toastEl = document.createElement("div");
      toastEl.id = "ekPzToast";
      toastEl.className = "ek-pz-toast";
      toastEl.setAttribute("role", "status");
      toastEl.setAttribute("aria-live", "polite");
      toastEl.innerHTML = '<span class="pz-toast-dot" aria-hidden="true"></span><span class="pz-toast-msg"></span>';
      document.body.appendChild(toastEl);
    }
    toastEl.querySelector(".pz-toast-msg").textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2200);
  }

  function build() {
    const panel = document.getElementById("gamePanel");
    if (!panel || panel.dataset.ekPzReady === "1") return;
    panel.dataset.ekPzReady = "1";
    panel.classList.remove("ek-ttt-view");
    panel.classList.add("ek-pz-view");

    const shell = document.createElement("div");
    shell.className = "pz-shell";
    shell.innerHTML = `
      <div class="pz-top-bar">
        <button type="button" class="pz-back-pill" id="ekPzBack">${SVG_BACK}<span id="ekPzBackLbl">Back to More</span></button>
        <button type="button" class="pz-sound-pill ${soundEnabled ? "" : "muted"}" id="ekPzSound" aria-pressed="${soundEnabled}">
          <span id="ekPzSoundIco">${soundEnabled ? SVG_SND_ON : SVG_SND_OFF}</span>
          <span id="ekPzSoundLbl">${soundEnabled ? "Sound ON" : "Muted"}</span>
        </button>
      </div>

      <header class="pz-header">
        <p class="pz-eyebrow" id="ekPzEyebrow">PLAY A LITTLE</p>
        <h1 class="pz-title" id="ekPzTitle">Play Zone</h1>
        <p class="pz-sub" id="ekPzSub">Quick brain-refresh games between study sessions</p>
      </header>

      <section class="pz-hub" id="ekPzHub" aria-label="6-in-1 Games">
        <div class="pz-stats-banner">
          <div class="pz-stat-block">
            <span class="pz-stat-label">Games Available</span>
            <span class="pz-stat-val">6 Modes</span>
          </div>
          <div class="pz-stat-block right">
            <span class="pz-stat-label">Total Sessions</span>
            <span class="pz-stat-val" id="ekPzTotalPlays">0</span>
          </div>
        </div>

        <div class="pz-grid">
          <button type="button" class="pz-game-card" data-open-game="ttt">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"><path d="M9 3v18M15 3v18M3 9h18M3 15h18"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-ttt">0 Wins</span>
            </div>
            <div>
              <div class="pz-card-title">Tic-Tac-Toe</div>
              <div class="pz-card-desc">Classic 3×3 vs Smart Anu Bot or 2P</div>
              <span class="pz-style-tag">Tap · Strategy</span>
            </div>
          </button>

          <button type="button" class="pz-game-card" data-open-game="g2048">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="4" y="4" width="7" height="7" rx="2"/><rect x="13" y="4" width="7" height="7" rx="2"/><rect x="4" y="13" width="7" height="7" rx="2"/><rect x="13" y="13" width="7" height="7" rx="2" fill="currentColor" fill-opacity="0.22"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-g2048">Best 0</span>
            </div>
            <div>
              <div class="pz-card-title">2048 Merge</div>
              <div class="pz-card-desc">Swipe &amp; combine tiles to reach 2048</div>
              <span class="pz-style-tag">Swipe · Logic</span>
            </div>
          </button>

          <button type="button" class="pz-game-card" data-open-game="memory">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="5" width="11" height="14" rx="2.5"/><path d="M9 5V3.5A1.5 1.5 0 0 1 10.5 2h8A1.5 1.5 0 0 1 20 3.5v12a1.5 1.5 0 0 1-1.5 1.5H15"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-memory">Best —</span>
            </div>
            <div>
              <div class="pz-card-title">Memory Flip</div>
              <div class="pz-card-desc">Match 8 hidden pairs in fewest moves</div>
              <span class="pz-style-tag">Tap · Focus</span>
            </div>
          </button>

          <button type="button" class="pz-game-card" data-open-game="math">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2L4 14h7l-1 8 10-12h-7l0-8Z"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-math">Best 0</span>
            </div>
            <div>
              <div class="pz-card-title">Math Blitz</div>
              <div class="pz-card-desc">45s speed maths with streak multiplier</div>
              <span class="pz-style-tag">Speed · Brain</span>
            </div>
          </button>

          <button type="button" class="pz-game-card" data-open-game="snake">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M4 17h6a3 3 0 0 0 0-6H8a3 3 0 0 1 0-6h10"/><circle cx="19" cy="5" r="1.5" fill="currentColor"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-snake">Best 0</span>
            </div>
            <div>
              <div class="pz-card-title">Nokia Snake</div>
              <div class="pz-card-desc">Classic retro LCD snake with 3 speed modes</div>
              <span class="pz-style-tag">Retro · Arcade</span>
            </div>
          </button>

          <button type="button" class="pz-game-card" data-open-game="simon">
            <div class="pz-card-top">
              <div class="pz-icon-box" aria-hidden="true">
                <svg width="23" height="23" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 3v18M3 12h18"/><circle cx="12" cy="12" r="3" fill="var(--pz-surface)"/></svg>
              </div>
              <span class="pz-best-chip" id="ekPzBadge-simon">Lvl 0</span>
            </div>
            <div>
              <div class="pz-card-title">Pattern Pulse</div>
              <div class="pz-card-desc">Watch glowing notes &amp; repeat sequence</div>
              <span class="pz-style-tag">Tap · Memory</span>
            </div>
          </button>
        </div>
      </section>

      <section class="pz-arena" id="ekPzArena" hidden>
        <div id="ekPzMount" style="width:100%;"></div>
        <div class="pz-how-to" id="ekPzHowTo"></div>
      </section>
    `;
    panel.appendChild(shell);

    const hubEl = shell.querySelector("#ekPzHub");
    const arenaEl = shell.querySelector("#ekPzArena");
    const mountEl = shell.querySelector("#ekPzMount");
    const howToEl = shell.querySelector("#ekPzHowTo");
    const backBtn = shell.querySelector("#ekPzBack");
    const backLbl = shell.querySelector("#ekPzBackLbl");
    const eyebrowEl = shell.querySelector("#ekPzEyebrow");
    const titleEl = shell.querySelector("#ekPzTitle");
    const subEl = shell.querySelector("#ekPzSub");
    const soundBtn = shell.querySelector("#ekPzSound");
    const soundIco = shell.querySelector("#ekPzSoundIco");
    const soundLbl = shell.querySelector("#ekPzSoundLbl");

    let activeGameId = null;
    let cleanupCurrentGame = null;

    function refreshHubBadges() {
      shell.querySelector("#ekPzTotalPlays").textContent = String(scores.totalPlays);
      shell.querySelector("#ekPzBadge-ttt").textContent = `${scores.tttWins} ${scores.tttWins === 1 ? "Win" : "Wins"}`;
      shell.querySelector("#ekPzBadge-g2048").textContent = `Best ${scores.g2048Best}`;
      shell.querySelector("#ekPzBadge-memory").textContent = scores.memoryBest ? `Best ${scores.memoryBest}m` : "Best —";
      shell.querySelector("#ekPzBadge-math").textContent = `Best ${scores.mathBest}`;
      shell.querySelector("#ekPzBadge-snake").textContent = `Best ${scores.snakeBest}`;
      shell.querySelector("#ekPzBadge-simon").textContent = `Lvl ${scores.simonBest}`;
    }

    function saveScores() {
      try { localStorage.setItem(SCORES_KEY, JSON.stringify(scores)); } catch {}
      refreshHubBadges();
    }

    function closeGame() {
      if (cleanupCurrentGame) {
        cleanupCurrentGame();
        cleanupCurrentGame = null;
      }
      if ("speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      activeGameId = null;
      mountEl.innerHTML = "";
      arenaEl.hidden = true;
      hubEl.hidden = false;
      eyebrowEl.textContent = "PLAY A LITTLE";
      titleEl.textContent = "Play Zone";
      subEl.textContent = "Quick brain-refresh games between study sessions";
      backLbl.textContent = "Back to More";
      refreshHubBadges();
    }

    function openGame(gameId) {
      if (!GAME_META[gameId]) return;
      if (cleanupCurrentGame) {
        cleanupCurrentGame();
        cleanupCurrentGame = null;
      }
      activeGameId = gameId;
      const meta = GAME_META[gameId];
      eyebrowEl.textContent = meta.eyebrow;
      titleEl.textContent = meta.title;
      subEl.textContent = meta.sub;
      howToEl.textContent = meta.howTo;
      backLbl.textContent = "All Games";

      hubEl.hidden = true;
      arenaEl.hidden = false;
      mountEl.innerHTML = "";

      scores.totalPlays += 1;
      saveScores();

      if (gameId === "ttt") cleanupCurrentGame = mountTicTacToe();
      else if (gameId === "g2048") cleanupCurrentGame = mount2048();
      else if (gameId === "memory") cleanupCurrentGame = mountMemory();
      else if (gameId === "math") cleanupCurrentGame = mountMathBlitz();
      else if (gameId === "snake") cleanupCurrentGame = mountSnake();
      else if (gameId === "simon") cleanupCurrentGame = mountSimon();

      window.scrollTo({ top: 0, behavior: "smooth" });
    }

    backBtn.addEventListener("click", () => {
      if (activeGameId) {
        closeGame();
        return;
      }
      const legacyBack = panel.querySelector(":scope > .sub-back, :scope > [data-back]");
      if (legacyBack && typeof legacyBack.click === "function") legacyBack.click();
      else document.querySelector('.nav-item[data-nav="moreView"]')?.click();
    });

    soundBtn.addEventListener("click", () => {
      soundEnabled = !soundEnabled;
      try { localStorage.setItem(SOUND_KEY, soundEnabled ? "1" : "0"); } catch {}
      soundBtn.classList.toggle("muted", !soundEnabled);
      soundBtn.setAttribute("aria-pressed", String(soundEnabled));
      soundIco.innerHTML = soundEnabled ? SVG_SND_ON : SVG_SND_OFF;
      soundLbl.textContent = soundEnabled ? "Sound ON" : "Muted";
      if (!soundEnabled && "speechSynthesis" in window) {
        try { window.speechSynthesis.cancel(); } catch {}
      }
      showToast(soundEnabled ? "Sound & voice ON" : "Sound muted");
    });

    shell.querySelectorAll("[data-open-game]").forEach((card) => {
      card.addEventListener("click", () => {
        playTone(480, 0.06, "sine", 0.06);
        openGame(card.dataset.openGame);
      });
    });

    // Cleanly stop timers/audio/RAF if user navigates away to another tab while mid-game
    const obs = new MutationObserver(() => {
      if (!panel.classList.contains("active") && activeGameId) {
        closeGame();
      }
    });
    obs.observe(panel, { attributes: true, attributeFilter: ["class"] });

    /* ------------------------------------------------------------------------
       GAME 1: TIC-TAC-TOE PRO (Anu Bot/2P + Neon Arcade Yellow X / White O + SVG Win Line)
       ------------------------------------------------------------------------ */
    function mountTicTacToe() {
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

      let mode = "bot";
      let board = Array(9).fill(null);
      let turn = "X";
      let over = false;
      let winLine = null;
      let botTimer = null;
      let tally = { X: 0, D: 0, O: 0 };

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-segmented" role="group" aria-label="Tic-Tac-Toe Mode">
            <button type="button" class="pz-seg-btn active" data-ttt-mode="bot">vs Anu Bot</button>
            <button type="button" class="pz-seg-btn" data-ttt-mode="2p">2 Players</button>
          </div>
          <div class="pz-hud">
            <div class="pz-hud-pill is-x"><span class="bx">Player X</span><strong id="pzTttX">0</strong></div>
            <div class="pz-hud-pill"><span>Draws</span><strong id="pzTttD">0</strong></div>
            <div class="pz-hud-pill is-o"><span class="bo" id="pzTttLabelO">Anu Bot O</span><strong id="pzTttO">0</strong></div>
          </div>
          <div class="pz-status-line" id="pzTttStatus">Player X Turn</div>
          <div class="pz-ttt-cabinet">
            <div class="pz-ttt-board" id="pzTttBoard"></div>
            <svg class="pz-win-svg" id="pzTttWinSvg" viewBox="0 0 300 300" aria-hidden="true"></svg>
          </div>
          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pzTttNew">New Game</button>
            <button type="button" class="pz-btn-secondary" id="pzTttReset">Reset Scores</button>
          </div>
        </div>
      `;

      const boardEl = mountEl.querySelector("#pzTttBoard");
      const statusEl = mountEl.querySelector("#pzTttStatus");
      const winSvgEl = mountEl.querySelector("#pzTttWinSvg");

      function checkWinner(b) {
        for (const line of WIN_LINES) {
          const [a, c, d] = line.cells;
          if (b[a] && b[a] === b[c] && b[a] === b[d]) return { winner: b[a], line };
        }
        if (b.every(Boolean)) return { winner: "D", line: null };
        return null;
      }

      function pickBotMove() {
        for (let i = 0; i < 9; i++) {
          if (!board[i]) {
            board[i] = "O";
            if (checkWinner(board)?.winner === "O") { board[i] = null; return i; }
            board[i] = null;
          }
        }
        for (let i = 0; i < 9; i++) {
          if (!board[i]) {
            board[i] = "X";
            if (checkWinner(board)?.winner === "X") { board[i] = null; return i; }
            board[i] = null;
          }
        }
        if (!board[4]) return 4;
        const corners = [0, 2, 6, 8].filter((i) => !board[i]);
        if (corners.length) return corners[Math.floor(Math.random() * corners.length)];
        const open = board.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0);
        return open[Math.floor(Math.random() * open.length)];
      }

      function render() {
        boardEl.innerHTML = "";
        board.forEach((cell, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = `pz-ttt-cell ${cell === "X" ? "is-x" : (cell === "O" ? "is-o" : "")}`;
          btn.disabled = Boolean(cell) || over || (mode === "bot" && turn === "O");
          btn.setAttribute("aria-label", `Cell ${idx + 1}${cell ? ": " + cell : ""}`);
          if (cell) btn.innerHTML = `<span>${cell}</span>`;
          btn.addEventListener("click", () => handleMove(idx, false));
          boardEl.appendChild(btn);
        });

        if (winLine) {
          const strokeCol = winLine.winner === "X" ? "#FACC15" : "#FFFFFF";
          winSvgEl.innerHTML = `<line id="pzTttWinLine" class="pz-win-stroke" x1="${winLine.x1}" y1="${winLine.y1}" x2="${winLine.x2}" y2="${winLine.y2}" stroke="${strokeCol}" style="filter:drop-shadow(0 0 8px ${strokeCol});"/>`;
          requestAnimationFrame(() => {
            requestAnimationFrame(() => {
              winSvgEl.querySelector("#pzTttWinLine")?.classList.add("animate");
            });
          });
        } else {
          winSvgEl.innerHTML = "";
        }
      }

      function handleMove(idx, isBot) {
        if (over || board[idx] || (!isBot && mode === "bot" && turn === "O")) return;
        board[idx] = turn;
        playTone(turn === "X" ? 560 : 420, 0.08, "sine", 0.08);

        const res = checkWinner(board);
        if (res) {
          over = true;
          statusEl.className = "pz-status-line";
          if (res.winner === "D") {
            tally.D++;
            mountEl.querySelector("#pzTttD").textContent = String(tally.D);
            statusEl.textContent = "It's a Draw!";
            statusEl.classList.add("draw");
            playTone(300, 0.14, "triangle", 0.07);
            speakPhrase("It's a draw");
          } else {
            winLine = { ...res.line, winner: res.winner };
            tally[res.winner]++;
            mountEl.querySelector(`#pzTtt${res.winner}`).textContent = String(tally[res.winner]);
            if (res.winner === "X") {
              scores.tttWins += 1;
              saveScores();
              statusEl.textContent = "Player X Won!";
              statusEl.classList.add("win-x");
              playWinChime();
              speakPhrase("Player X, won the match");
            } else {
              statusEl.textContent = mode === "bot" ? "Anu Bot Won!" : "Player O Won!";
              statusEl.classList.add("win-o");
              mode === "bot" ? playFailTone() : playWinChime();
              speakPhrase(mode === "bot" ? "Anu Bot, won the match" : "Player O, won the match");
            }
          }
          render();
          return;
        }

        turn = turn === "X" ? "O" : "X";
        statusEl.className = "pz-status-line";
        statusEl.textContent = turn === "O" && mode === "bot" ? "Anu Bot thinking..." : `Player ${turn} Turn`;
        render();

        if (mode === "bot" && turn === "O" && !over) {
          botTimer = setTimeout(() => {
            const mv = pickBotMove();
            if (mv !== undefined) handleMove(mv, true);
          }, 340);
        }
      }

      function resetRound() {
        clearTimeout(botTimer);
        board = Array(9).fill(null);
        turn = "X";
        over = false;
        winLine = null;
        statusEl.className = "pz-status-line";
        statusEl.textContent = "Player X Turn";
        render();
      }

      mountEl.querySelectorAll("[data-ttt-mode]").forEach((btn) => {
        btn.addEventListener("click", () => {
          mode = btn.dataset.tttMode;
          mountEl.querySelectorAll("[data-ttt-mode]").forEach((b) => b.classList.toggle("active", b === btn));
          mountEl.querySelector("#pzTttLabelO").textContent = mode === "bot" ? "Anu Bot O" : "Player O";
          tally = { X: 0, D: 0, O: 0 };
          mountEl.querySelector("#pzTttX").textContent = "0";
          mountEl.querySelector("#pzTttD").textContent = "0";
          mountEl.querySelector("#pzTttO").textContent = "0";
          resetRound();
        });
      });

      mountEl.querySelector("#pzTttNew").addEventListener("click", () => {
        playTone(420, 0.06);
        resetRound();
      });
      mountEl.querySelector("#pzTttReset").addEventListener("click", () => {
        tally = { X: 0, D: 0, O: 0 };
        mountEl.querySelector("#pzTttX").textContent = "0";
        mountEl.querySelector("#pzTttD").textContent = "0";
        mountEl.querySelector("#pzTttO").textContent = "0";
        resetRound();
        showToast("Scores reset");
      });

      resetRound();
      return () => clearTimeout(botTimer);
    }

    /* ------------------------------------------------------------------------
       GAME 2: 2048 MERGE (SWIPE + ARROW KEYS)
       ------------------------------------------------------------------------ */
    function mount2048() {
      let grid = [];
      let score = 0;
      let wonShown = false;
      let startX = 0;
      let startY = 0;

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-hud">
            <div class="pz-hud-pill"><span>Score</span><strong id="pz2048Score">0</strong></div>
            <div class="pz-hud-pill"><span>Best</span><strong id="pz2048Best">${scores.g2048Best}</strong></div>
          </div>
          <div class="pz-status-line" id="pz2048Status">Swipe to merge matching tiles</div>
          <div class="pz-2048-board" id="pz2048Board"></div>
          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pz2048Reset">New Game</button>
          </div>
        </div>
      `;

      const boardEl = mountEl.querySelector("#pz2048Board");
      const scoreEl = mountEl.querySelector("#pz2048Score");
      const bestEl = mountEl.querySelector("#pz2048Best");
      const statusEl = mountEl.querySelector("#pz2048Status");

      function addRandomTile() {
        const empty = [];
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (grid[r][c] === 0) empty.push([r, c]);
          }
        }
        if (!empty.length) return null;
        const [r, c] = empty[Math.floor(Math.random() * empty.length)];
        grid[r][c] = Math.random() < 0.88 ? 2 : 4;
        return `${r}-${c}`;
      }

      function render(newKey = "") {
        boardEl.innerHTML = "";
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            const val = grid[r][c];
            const cell = document.createElement("div");
            const cls = val <= 2048 ? `pz-tile-${val}` : "pz-tile-2048";
            cell.className = `pz-2048-cell ${cls}${newKey === `${r}-${c}` ? " pop" : ""}`;
            cell.textContent = val ? String(val) : "";
            boardEl.appendChild(cell);
          }
        }
        scoreEl.textContent = String(score);
        if (score > scores.g2048Best) {
          scores.g2048Best = score;
          saveScores();
        }
        bestEl.textContent = String(scores.g2048Best);
      }

      function slideRow(row) {
        const filtered = row.filter((v) => v !== 0);
        const merged = [];
        let gained = 0;
        for (let i = 0; i < filtered.length; i++) {
          if (filtered[i] === filtered[i + 1]) {
            const val = filtered[i] * 2;
            merged.push(val);
            gained += val;
            i++;
          } else {
            merged.push(filtered[i]);
          }
        }
        while (merged.length < 4) merged.push(0);
        return { row: merged, gained };
      }

      function hasMoves() {
        for (let r = 0; r < 4; r++) {
          for (let c = 0; c < 4; c++) {
            if (grid[r][c] === 0) return true;
            if (r < 3 && grid[r][c] === grid[r + 1][c]) return true;
            if (c < 3 && grid[r][c] === grid[r][c + 1]) return true;
          }
        }
        return false;
      }

      function move(dir) {
        const before = JSON.stringify(grid);
        let totalGained = 0;
        if (dir === "left" || dir === "right") {
          for (let r = 0; r < 4; r++) {
            const line = [...grid[r]];
            if (dir === "right") line.reverse();
            const res = slideRow(line);
            if (dir === "right") res.row.reverse();
            grid[r] = res.row;
            totalGained += res.gained;
          }
        } else {
          for (let c = 0; c < 4; c++) {
            const line = [grid[0][c], grid[1][c], grid[2][c], grid[3][c]];
            if (dir === "down") line.reverse();
            const res = slideRow(line);
            if (dir === "down") res.row.reverse();
            for (let r = 0; r < 4; r++) grid[r][c] = res.row[r];
            totalGained += res.gained;
          }
        }
        if (JSON.stringify(grid) !== before) {
          score += totalGained;
          playTone(totalGained ? 580 : 320, 0.06, "sine", 0.06);
          const key = addRandomTile();
          render(key);
          if (!wonShown && grid.some((row) => row.includes(2048))) {
            wonShown = true;
            statusEl.textContent = "2048 Reached! Keep pushing!";
            playWinChime();
          } else if (!hasMoves()) {
            statusEl.textContent = `Game Over — Score ${score}`;
            playFailTone();
          }
        }
      }

      function reset() {
        grid = Array.from({ length: 4 }, () => Array(4).fill(0));
        score = 0;
        wonShown = false;
        statusEl.textContent = "Swipe to merge matching tiles";
        addRandomTile();
        render(addRandomTile());
      }

      function onKey(e) {
        const map = { ArrowLeft: "left", ArrowRight: "right", ArrowUp: "up", ArrowDown: "down" };
        if (map[e.key]) {
          e.preventDefault();
          move(map[e.key]);
        }
      }

      boardEl.addEventListener("touchstart", (e) => {
        startX = e.changedTouches[0].clientX;
        startY = e.changedTouches[0].clientY;
      }, { passive: true });

      boardEl.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - startX;
        const dy = e.changedTouches[0].clientY - startY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
        move(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
      }, { passive: true });

      window.addEventListener("keydown", onKey);
      mountEl.querySelector("#pz2048Reset").addEventListener("click", reset);
      reset();

      return () => window.removeEventListener("keydown", onKey);
    }

    /* ------------------------------------------------------------------------
       GAME 3: MEMORY FLIP (4x4 STUDY ICON PAIRS)
       ------------------------------------------------------------------------ */
    function mountMemory() {
      const ICONS = ["📐", "⚛️", "🧪", "🧬", "📚", "💡", "🎯", "🚀"];
      let deck = [];
      let flipped = [];
      let matched = 0;
      let moves = 0;
      let locked = false;
      let flipTimer = null;

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-hud">
            <div class="pz-hud-pill"><span>Moves</span><strong id="pzMemMoves">0</strong></div>
            <div class="pz-hud-pill"><span>Pairs</span><strong id="pzMemPairs">0 / 8</strong></div>
            <div class="pz-hud-pill"><span>Best</span><strong id="pzMemBest">${scores.memoryBest ? scores.memoryBest + "m" : "—"}</strong></div>
          </div>
          <div class="pz-status-line" id="pzMemStatus">Flip two cards to match</div>
          <div class="pz-memory-grid" id="pzMemGrid"></div>
          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pzMemReset">Shuffle Again</button>
          </div>
        </div>
      `;

      const gridEl = mountEl.querySelector("#pzMemGrid");
      const movesEl = mountEl.querySelector("#pzMemMoves");
      const pairsEl = mountEl.querySelector("#pzMemPairs");
      const bestEl = mountEl.querySelector("#pzMemBest");
      const statusEl = mountEl.querySelector("#pzMemStatus");

      function setup() {
        clearTimeout(flipTimer);
        deck = [...ICONS, ...ICONS].sort(() => Math.random() - 0.5);
        flipped = [];
        matched = 0;
        moves = 0;
        locked = false;
        movesEl.textContent = "0";
        pairsEl.textContent = "0 / 8";
        statusEl.textContent = "Flip two cards to match";
        gridEl.innerHTML = "";

        deck.forEach((emoji, idx) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pz-mem-card";
          btn.setAttribute("aria-label", `Memory card ${idx + 1}`);
          btn.innerHTML = `<span class="pz-mem-face pz-mem-front">?</span><span class="pz-mem-face pz-mem-back">${emoji}</span>`;
          btn.addEventListener("click", () => flipCard(btn, idx));
          gridEl.appendChild(btn);
        });
      }

      function flipCard(btn, idx) {
        if (locked || btn.classList.contains("flipped") || btn.classList.contains("matched")) return;
        btn.classList.add("flipped");
        playTone(460, 0.05, "sine", 0.06);
        flipped.push({ btn, emoji: deck[idx] });

        if (flipped.length === 2) {
          moves++;
          movesEl.textContent = String(moves);
          const [first, second] = flipped;
          if (first.emoji === second.emoji) {
            first.btn.classList.add("matched");
            second.btn.classList.add("matched");
            matched++;
            pairsEl.textContent = `${matched} / 8`;
            flipped = [];
            playTone(680, 0.09, "triangle", 0.09);

            if (matched === 8) {
              statusEl.textContent = `Cleared in ${moves} moves!`;
              playWinChime();
              if (!scores.memoryBest || moves < scores.memoryBest) {
                scores.memoryBest = moves;
                saveScores();
                bestEl.textContent = `${moves}m`;
              }
            }
          } else {
            locked = true;
            flipTimer = setTimeout(() => {
              first.btn.classList.remove("flipped");
              second.btn.classList.remove("flipped");
              flipped = [];
              locked = false;
            }, 680);
          }
        }
      }

      mountEl.querySelector("#pzMemReset").addEventListener("click", setup);
      setup();
      return () => clearTimeout(flipTimer);
    }

    /* ------------------------------------------------------------------------
       GAME 4: MATH BLITZ (45s STUDENT SPEED MATHS SPRINT)
       ------------------------------------------------------------------------ */
    function mountMathBlitz() {
      const DURATION = 45;
      let timeLeft = DURATION;
      let score = 0;
      let streak = 0;
      let running = false;
      let qLocked = false;
      let currentAns = 0;
      let tickInterval = null;
      let nextQTimer = null;

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-hud">
            <div class="pz-hud-pill"><span>Score</span><strong id="pzMbScore">0</strong></div>
            <div class="pz-hud-pill"><span>Time</span><strong id="pzMbTime">45s</strong></div>
            <div class="pz-hud-pill"><span>Best</span><strong id="pzMbBest">${scores.mathBest}</strong></div>
          </div>
          <div class="pz-blitz-track"><div class="pz-blitz-fill" id="pzMbBar"></div></div>
          <div class="pz-blitz-box">
            <div class="pz-blitz-badge" id="pzMbStreak">Ready · 45s Sprint</div>
            <div class="pz-blitz-eq" id="pzMbEq">Tap Start!</div>
          </div>
          <div class="pz-blitz-opts" id="pzMbOpts"></div>
          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pzMbStart">Start Sprint</button>
          </div>
        </div>
      `;

      const scoreEl = mountEl.querySelector("#pzMbScore");
      const timeEl = mountEl.querySelector("#pzMbTime");
      const bestEl = mountEl.querySelector("#pzMbBest");
      const barEl = mountEl.querySelector("#pzMbBar");
      const streakEl = mountEl.querySelector("#pzMbStreak");
      const eqEl = mountEl.querySelector("#pzMbEq");
      const optsEl = mountEl.querySelector("#pzMbOpts");
      const startBtn = mountEl.querySelector("#pzMbStart");

      function nextQuestion() {
        qLocked = false;
        const ops = ["+", "−", "×", "÷"];
        const op = ops[Math.floor(Math.random() * ops.length)];
        let a;
        let b;
        let ans;

        if (op === "+") {
          a = 8 + Math.floor(Math.random() * 42);
          b = 6 + Math.floor(Math.random() * 38);
          ans = a + b;
        } else if (op === "−") {
          a = 20 + Math.floor(Math.random() * 55);
          b = 5 + Math.floor(Math.random() * (a - 4));
          ans = a - b;
        } else if (op === "×") {
          a = 3 + Math.floor(Math.random() * 13);
          b = 3 + Math.floor(Math.random() * 11);
          ans = a * b;
        } else {
          b = 2 + Math.floor(Math.random() * 11);
          ans = 2 + Math.floor(Math.random() * 12);
          a = b * ans;
        }

        currentAns = ans;
        eqEl.textContent = `${a} ${op} ${b} = ?`;

        const choices = new Set([ans]);
        while (choices.size < 4) {
          const offset = (Math.floor(Math.random() * 11) - 5) || 3;
          const wrong = ans + offset;
          if (wrong >= 0 && wrong !== ans) choices.add(wrong);
        }

        optsEl.innerHTML = "";
        Array.from(choices).sort(() => Math.random() - 0.5).forEach((val) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "pz-blitz-opt";
          btn.textContent = String(val);
          btn.addEventListener("click", () => handleAnswer(btn, val));
          optsEl.appendChild(btn);
        });
      }

      function handleAnswer(btn, val) {
        if (!running || qLocked) return;
        if (val === currentAns) {
          qLocked = true;
          streak++;
          const mult = streak >= 6 ? 3 : streak >= 3 ? 2 : 1;
          score += 10 * mult;
          if (streak % 5 === 0) {
            timeLeft = Math.min(DURATION, timeLeft + 2);
            showToast("🔥 5 Streak! +2s bonus");
          }
          btn.classList.add("correct");
          playTone(620 + Math.min(streak * 25, 220), 0.07, "triangle", 0.08);
          scoreEl.textContent = String(score);
          streakEl.textContent = `Streak ${streak} · x${mult} Points`;
          nextQTimer = setTimeout(() => { if (running) nextQuestion(); }, 140);
        } else {
          streak = 0;
          timeLeft = Math.max(0, timeLeft - 2);
          btn.classList.add("wrong");
          playFailTone();
          streakEl.textContent = "Oops! −2s penalty";
        }
      }

      function finishGame() {
        running = false;
        clearInterval(tickInterval);
        clearTimeout(nextQTimer);
        optsEl.innerHTML = "";
        eqEl.textContent = `Score: ${score}`;
        streakEl.textContent = "Time Up!";
        startBtn.textContent = "Play Again";
        if (score > scores.mathBest) {
          scores.mathBest = score;
          saveScores();
          bestEl.textContent = String(scores.mathBest);
          playWinChime();
          showToast("New Math Blitz High Score!");
        }
      }

      function startSprint() {
        clearInterval(tickInterval);
        clearTimeout(nextQTimer);
        timeLeft = DURATION;
        score = 0;
        streak = 0;
        running = true;
        scoreEl.textContent = "0";
        timeEl.textContent = `${DURATION}s`;
        barEl.style.width = "100%";
        streakEl.textContent = "Streak 0 · x1 Points";
        startBtn.textContent = "Restart";
        nextQuestion();

        tickInterval = setInterval(() => {
          timeLeft -= 0.1;
          if (timeLeft <= 0) {
            timeLeft = 0;
            timeEl.textContent = "0s";
            barEl.style.width = "0%";
            finishGame();
            return;
          }
          timeEl.textContent = `${Math.ceil(timeLeft)}s`;
          barEl.style.width = `${(timeLeft / DURATION) * 100}%`;
        }, 100);
      }

      startBtn.addEventListener("click", startSprint);
      return () => {
        clearInterval(tickInterval);
        clearTimeout(nextQTimer);
      };
    }

    /* ------------------------------------------------------------------------
       GAME 5: CLASSIC NOKIA 3310 SNAKE (RETRO LCD + SLOW / NORMAL / HIGH)
       ------------------------------------------------------------------------ */
    function mountSnake() {
      const GRID = 16;
      const SPEED_MS = { slow: 225, normal: 140, high: 82 };

      let speedMode = "normal";
      let snake = [];
      let dir = { x: 1, y: 0 };
      let nextDir = { x: 1, y: 0 };
      let turnLocked = false;
      let food = { x: 11, y: 8 };
      let score = 0;
      let running = false;
      let paused = false;
      let rafId = null;
      let lastStepTime = 0;
      let touchStartX = 0;
      let touchStartY = 0;

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-hud">
            <div class="pz-hud-pill"><span>Score</span><strong id="pzSnScore">0</strong></div>
            <div class="pz-hud-pill"><span>Best</span><strong id="pzSnBest">${scores.snakeBest}</strong></div>
          </div>
          <div class="pz-status-line" id="pzSnStatus">Press Start to play</div>

          <div class="pz-nokia-bezel">
            <div class="pz-nokia-brand">
              <span>EKAVRIT · 3310</span>
              <span id="pzSnLcdMode">NORMAL</span>
            </div>
            <div class="pz-nokia-lcd">
              <div class="pz-nokia-bar">
                <span id="pzSnLcdScore">0000</span>
                <span id="pzSnLcdHi">HI ${String(scores.snakeBest).padStart(4, "0")}</span>
              </div>
              <div class="pz-snake-wrap" id="pzSnWrap">
                <canvas class="pz-snake-canvas" id="pzSnCanvas"></canvas>
              </div>
            </div>
          </div>

          <div class="pz-dpad" aria-label="Snake controls">
            <button type="button" class="pz-dpad-btn pz-dpad-up" data-sn-dir="up" aria-label="Up">▲</button>
            <button type="button" class="pz-dpad-btn pz-dpad-left" data-sn-dir="left" aria-label="Left">◀</button>
            <button type="button" class="pz-dpad-btn pz-dpad-down" data-sn-dir="down" aria-label="Down">▼</button>
            <button type="button" class="pz-dpad-btn pz-dpad-right" data-sn-dir="right" aria-label="Right">▶</button>
          </div>

          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pzSnStart">Start</button>
            <button type="button" class="pz-btn-secondary" id="pzSnPause">Pause</button>
          </div>

          <div class="pz-speed-box">
            <span class="pz-speed-lbl">Speed Mode</span>
            <div class="pz-segmented" role="group" aria-label="Snake speed mode">
              <button type="button" class="pz-seg-btn" data-sn-speed="slow">Slow</button>
              <button type="button" class="pz-seg-btn active" data-sn-speed="normal">Normal</button>
              <button type="button" class="pz-seg-btn" data-sn-speed="high">High</button>
            </div>
          </div>
        </div>
      `;

      const wrapEl = mountEl.querySelector("#pzSnWrap");
      const canvas = mountEl.querySelector("#pzSnCanvas");
      const ctx = canvas.getContext("2d");
      const scoreEl = mountEl.querySelector("#pzSnScore");
      const bestEl = mountEl.querySelector("#pzSnBest");
      const lcdScoreEl = mountEl.querySelector("#pzSnLcdScore");
      const lcdHiEl = mountEl.querySelector("#pzSnLcdHi");
      const lcdModeEl = mountEl.querySelector("#pzSnLcdMode");
      const statusEl = mountEl.querySelector("#pzSnStatus");
      const startBtn = mountEl.querySelector("#pzSnStart");
      const pauseBtn = mountEl.querySelector("#pzSnPause");

      function resizeCanvas() {
        const rect = wrapEl.getBoundingClientRect();
        const dpr = window.devicePixelRatio || 1;
        canvas.width = Math.max(200, Math.floor(rect.width * dpr));
        canvas.height = Math.max(200, Math.floor(rect.height * dpr));
        draw();
      }

      function spawnFood() {
        let spot;
        do {
          spot = { x: Math.floor(Math.random() * GRID), y: Math.floor(Math.random() * GRID) };
        } while (snake.some((s) => s.x === spot.x && s.y === spot.y));
        food = spot;
      }

      function draw() {
        const w = canvas.width;
        const cell = w / GRID;
        const LCD_BG = "#9bbc0f";
        const LCD_GRID = "rgba(15, 56, 15, 0.08)";
        const LCD_DARK = "#0f380f";
        const LCD_MID = "#306230";

        ctx.fillStyle = LCD_BG;
        ctx.fillRect(0, 0, w, w);

        ctx.strokeStyle = LCD_GRID;
        ctx.lineWidth = Math.max(1, Math.floor(cell * 0.06));
        for (let i = 1; i < GRID; i++) {
          const pos = Math.round(i * cell);
          ctx.beginPath(); ctx.moveTo(pos, 0); ctx.lineTo(pos, w); ctx.stroke();
          ctx.beginPath(); ctx.moveTo(0, pos); ctx.lineTo(w, pos); ctx.stroke();
        }

        ctx.strokeStyle = LCD_DARK;
        ctx.lineWidth = Math.max(2, Math.floor(cell * 0.14));
        ctx.strokeRect(1, 1, w - 2, w - 2);

        const fx = food.x * cell;
        const fy = food.y * cell;
        const p = cell / 3;
        ctx.fillStyle = LCD_DARK;
        ctx.fillRect(fx + p, fy + 1, p, p - 1);
        ctx.fillRect(fx + p, fy + p * 2, p, p - 1);
        ctx.fillRect(fx + 1, fy + p, p - 1, p);
        ctx.fillRect(fx + p * 2, fy + p, p - 1, p);
        ctx.fillStyle = LCD_MID;
        ctx.fillRect(fx + p + 1, fy + p + 1, p - 2, p - 2);

        snake.forEach((seg, i) => {
          const gap = Math.max(1.5, cell * 0.11);
          const x = seg.x * cell + gap;
          const y = seg.y * cell + gap;
          const size = cell - gap * 2;
          ctx.fillStyle = LCD_DARK;
          ctx.fillRect(x, y, size, size);

          if (i === 0) {
            ctx.fillStyle = LCD_BG;
            const eye = Math.max(2, size * 0.22);
            if (dir.x === 1) {
              ctx.fillRect(x + size - eye * 1.5, y + size * 0.18, eye, eye);
              ctx.fillRect(x + size - eye * 1.5, y + size * 0.62, eye, eye);
            } else if (dir.x === -1) {
              ctx.fillRect(x + eye * 0.5, y + size * 0.18, eye, eye);
              ctx.fillRect(x + eye * 0.5, y + size * 0.62, eye, eye);
            } else if (dir.y === -1) {
              ctx.fillRect(x + size * 0.18, y + eye * 0.5, eye, eye);
              ctx.fillRect(x + size * 0.62, y + eye * 0.5, eye, eye);
            } else {
              ctx.fillRect(x + size * 0.18, y + size - eye * 1.5, eye, eye);
              ctx.fillRect(x + size * 0.62, y + size - eye * 1.5, eye, eye);
            }
          } else {
            ctx.fillStyle = LCD_BG;
            const dot = Math.max(1.5, size * 0.2);
            ctx.fillRect(x + (size - dot) / 2, y + (size - dot) / 2, dot, dot);
          }
        });
      }

      function step() {
        dir = nextDir;
        turnLocked = false;
        const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
        const hitWall = head.x < 0 || head.y < 0 || head.x >= GRID || head.y >= GRID;
        const hitSelf = snake.some((s) => s.x === head.x && s.y === head.y);
        if (hitWall || hitSelf) {
          running = false;
          statusEl.textContent = `Game Over! Score: ${score}`;
          startBtn.textContent = "Play Again";
          playTone(180, 0.16, "square", 0.06);
          setTimeout(() => playTone(120, 0.24, "square", 0.06), 140);
          return;
        }
        snake.unshift(head);
        if (head.x === food.x && head.y === food.y) {
          score += 10;
          scoreEl.textContent = String(score);
          lcdScoreEl.textContent = String(score).padStart(4, "0");
          playTone(880, 0.055, "square", 0.055);
          if (score > scores.snakeBest) {
            scores.snakeBest = score;
            saveScores();
            bestEl.textContent = String(scores.snakeBest);
            lcdHiEl.textContent = `HI ${String(scores.snakeBest).padStart(4, "0")}`;
          }
          spawnFood();
        } else {
          snake.pop();
        }
      }

      function loop(ts) {
        rafId = requestAnimationFrame(loop);
        if (!running || paused) return;
        const stepMs = SPEED_MS[speedMode] || SPEED_MS.normal;
        if (ts - lastStepTime >= stepMs) {
          lastStepTime = ts;
          step();
          draw();
        }
      }

      function setDirection(d) {
        if (turnLocked) return;
        let changed = false;
        if (d === "up" && dir.y !== 1) { nextDir = { x: 0, y: -1 }; changed = true; }
        if (d === "down" && dir.y !== -1) { nextDir = { x: 0, y: 1 }; changed = true; }
        if (d === "left" && dir.x !== 1) { nextDir = { x: -1, y: 0 }; changed = true; }
        if (d === "right" && dir.x !== -1) { nextDir = { x: 1, y: 0 }; changed = true; }
        if (changed) turnLocked = true;
      }

      function startNew() {
        snake = [{ x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 }, { x: 3, y: 8 }];
        dir = { x: 1, y: 0 };
        nextDir = { x: 1, y: 0 };
        turnLocked = false;
        score = 0;
        paused = false;
        running = true;
        lastStepTime = performance.now();
        scoreEl.textContent = "0";
        lcdScoreEl.textContent = "0000";
        statusEl.textContent = `Nokia Classic · ${speedMode.toUpperCase()} speed`;
        startBtn.textContent = "Restart";
        pauseBtn.textContent = "Pause";
        playTone(660, 0.06, "square", 0.05);
        spawnFood();
        draw();
      }

      function onKey(e) {
        const map = { ArrowUp: "up", ArrowDown: "down", ArrowLeft: "left", ArrowRight: "right", w: "up", s: "down", a: "left", d: "right" };
        if (map[e.key]) {
          e.preventDefault();
          setDirection(map[e.key]);
        }
      }

      wrapEl.addEventListener("touchstart", (e) => {
        touchStartX = e.changedTouches[0].clientX;
        touchStartY = e.changedTouches[0].clientY;
      }, { passive: true });

      wrapEl.addEventListener("touchend", (e) => {
        const dx = e.changedTouches[0].clientX - touchStartX;
        const dy = e.changedTouches[0].clientY - touchStartY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 20) return;
        setDirection(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "right" : "left") : (dy > 0 ? "down" : "up"));
      }, { passive: true });

      mountEl.querySelectorAll("[data-sn-dir]").forEach((btn) => {
        btn.addEventListener("click", () => setDirection(btn.dataset.snDir));
      });

      mountEl.querySelectorAll("[data-sn-speed]").forEach((btn) => {
        btn.addEventListener("click", () => {
          speedMode = btn.dataset.snSpeed;
          mountEl.querySelectorAll("[data-sn-speed]").forEach((b) => b.classList.toggle("active", b === btn));
          lcdModeEl.textContent = speedMode.toUpperCase();
          playTone(520, 0.05, "square", 0.045);
          if (running && !paused) statusEl.textContent = `Nokia Classic · ${speedMode.toUpperCase()} speed`;
          else showToast(`Speed set to ${speedMode.toUpperCase()}`);
        });
      });

      startBtn.addEventListener("click", startNew);
      pauseBtn.addEventListener("click", () => {
        if (!running) return;
        paused = !paused;
        lastStepTime = performance.now();
        pauseBtn.textContent = paused ? "Resume" : "Pause";
        statusEl.textContent = paused ? "Paused" : `Nokia Classic · ${speedMode.toUpperCase()} speed`;
      });

      window.addEventListener("keydown", onKey);
      window.addEventListener("resize", resizeCanvas);

      snake = [{ x: 6, y: 8 }, { x: 5, y: 8 }, { x: 4, y: 8 }, { x: 3, y: 8 }];
      resizeCanvas();
      rafId = requestAnimationFrame(loop);

      return () => {
        cancelAnimationFrame(rafId);
        window.removeEventListener("keydown", onKey);
        window.removeEventListener("resize", resizeCanvas);
      };
    }

    /* ------------------------------------------------------------------------
       GAME 6: PATTERN PULSE (4-PAD MUSICAL SIMON MEMORY)
       ------------------------------------------------------------------------ */
    function mountSimon() {
      const FREQS = [329.63, 440.0, 554.37, 659.25];
      let sequence = [];
      let userStep = 0;
      let accepting = false;
      let timers = [];

      mountEl.innerHTML = `
        <div class="pz-arena-card">
          <div class="pz-hud">
            <div class="pz-hud-pill"><span>Level</span><strong id="pzSmLvl">0</strong></div>
            <div class="pz-hud-pill"><span>Best Level</span><strong id="pzSmBest">${scores.simonBest}</strong></div>
          </div>
          <div class="pz-status-line" id="pzSmStatus">Tap Start to watch pattern</div>
          <div class="pz-simon-grid">
            <button type="button" class="pz-simon-pad" data-pad="0" aria-label="Green pad"></button>
            <button type="button" class="pz-simon-pad" data-pad="1" aria-label="Blue pad"></button>
            <button type="button" class="pz-simon-pad" data-pad="2" aria-label="Amber pad"></button>
            <button type="button" class="pz-simon-pad" data-pad="3" aria-label="Rose pad"></button>
          </div>
          <div class="pz-controls-row">
            <button type="button" class="pz-btn-primary" id="pzSmStart">Start Sequence</button>
          </div>
        </div>
      `;

      const lvlEl = mountEl.querySelector("#pzSmLvl");
      const bestEl = mountEl.querySelector("#pzSmBest");
      const statusEl = mountEl.querySelector("#pzSmStatus");
      const startBtn = mountEl.querySelector("#pzSmStart");
      const pads = Array.from(mountEl.querySelectorAll(".pz-simon-pad"));

      function clearTimers() {
        timers.forEach((t) => clearTimeout(t));
        timers = [];
      }

      function flashPad(idx, ms = 320) {
        const pad = pads[idx];
        if (!pad) return;
        pad.classList.add("lit");
        playTone(FREQS[idx], ms / 1000, "triangle", 0.1);
        timers.push(setTimeout(() => pad.classList.remove("lit"), ms));
      }

      function playRound() {
        accepting = false;
        userStep = 0;
        sequence.push(Math.floor(Math.random() * 4));
        const lvl = sequence.length;
        lvlEl.textContent = String(lvl);
        statusEl.textContent = `Watch closely... (Level ${lvl})`;

        sequence.forEach((padIdx, i) => {
          timers.push(setTimeout(() => {
            flashPad(padIdx, 330);
            if (i === sequence.length - 1) {
              timers.push(setTimeout(() => {
                accepting = true;
                statusEl.textContent = "Your turn! Repeat it";
              }, 420));
            }
          }, 520 * (i + 1)));
        });
      }

      pads.forEach((pad) => {
        pad.addEventListener("click", () => {
          if (!accepting) return;
          const idx = Number(pad.dataset.pad);
          flashPad(idx, 200);

          if (idx !== sequence[userStep]) {
            accepting = false;
            statusEl.textContent = `Wrong pad! Reached Level ${sequence.length}`;
            startBtn.textContent = "Try Again";
            playFailTone();
            return;
          }

          userStep++;
          if (userStep === sequence.length) {
            accepting = false;
            if (sequence.length > scores.simonBest) {
              scores.simonBest = sequence.length;
              saveScores();
              bestEl.textContent = String(scores.simonBest);
            }
            statusEl.textContent = "Nice! Next level...";
            timers.push(setTimeout(playRound, 750));
          }
        });
      });

      startBtn.addEventListener("click", () => {
        clearTimers();
        sequence = [];
        startBtn.textContent = "Restart";
        playRound();
      });

      return clearTimers;
    }

    refreshHubBadges();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", build);
  } else {
    build();
  }
})();
