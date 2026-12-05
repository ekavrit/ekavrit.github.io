(() => {
  "use strict";
  // Songfy uses bundled local MP3 files only; it never streams music from the web.

  const songs = [
    { id: "mind-journey", title: "Mind Journey", artist: "The_Mountain", file: "songs/mind-journey.mp3" },
    { id: "relax-your-mind", title: "Relax Your Mind", artist: "RodrigoLCIR", file: "songs/relax-your-mind.mp3" },
    { id: "clear-your-mind", title: "Clear Your Mind", artist: "Peter de Leeuw", file: "songs/clear-your-mind.mp3" }
  ];

  const panel = document.querySelector("#songfyPanel .song-feature-card");
  if (!panel) return;

  panel.innerHTML = `
    <div class="songfy-heading">
      <h2>Songfy</h2>
      <p>Three peaceful tracks for your study time.</p>
    </div>
    <div class="songfy-list" id="songfyList"></div>
    <p class="songfy-credit">Music by The_Mountain, RodrigoLCIR and Peter de Leeuw via Pixabay</p>
  `;

  const list = panel.querySelector("#songfyList");
  let activeAudio = null;

  function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
    const whole = Math.floor(seconds);
    return String(Math.floor(whole / 60)).padStart(2, "0") + ":" +
      String(whole % 60).padStart(2, "0");
  }

  function setError(row, message) {
    const error = row.querySelector(".songfy-error");
    error.textContent = message;
    error.hidden = !message;
  }

  function updateRow(row, audio, button, seek, current, total) {
    const playing = !audio.paused && !audio.ended;
    button.textContent = playing ? "Ⅱ" : "▶";
    button.setAttribute("aria-label", (playing ? "Pause " : "Play ") + row.dataset.title);
    button.setAttribute("aria-pressed", String(playing));
    seek.value = Number.isFinite(audio.duration) && audio.duration > 0
      ? String(Math.round((audio.currentTime / audio.duration) * 1000))
      : "0";
    current.textContent = formatTime(audio.currentTime);
    total.textContent = formatTime(audio.duration);
  }

  function pauseOtherSongs(currentAudio) {
    list.querySelectorAll(".songfy-row").forEach(row => {
      const audio = row.querySelector("audio");
      if (audio && audio !== currentAudio && !audio.paused) {
        audio.pause();
        const button = row.querySelector(".songfy-play");
        button.textContent = "▶";
        button.setAttribute("aria-label", "Play " + row.dataset.title);
        button.setAttribute("aria-pressed", "false");
      }
    });
  }

  songs.forEach(song => {
    const row = document.createElement("article");
    row.className = "songfy-row";
    row.dataset.title = song.title;
    row.innerHTML = `
      <div class="songfy-main">
        <div class="songfy-copy">
          <strong class="songfy-title"></strong>
          <span class="songfy-artist"></span>
        </div>
        <button class="songfy-play" type="button" aria-label="Play song" aria-pressed="false">▶</button>
      </div>
      <div class="songfy-progress">
        <span class="songfy-current">00:00</span>
        <input class="songfy-seek" type="range" min="0" max="1000" step="1" value="0" aria-label="Seek in song">
        <span class="songfy-total">--:--</span>
      </div>
      <p class="songfy-error" role="status" aria-live="polite" hidden></p>
    `;

    row.querySelector(".songfy-title").textContent = song.title;
    row.querySelector(".songfy-artist").textContent = song.artist;

    const audio = document.createElement("audio");
    audio.preload = "metadata";
    audio.src = song.file;
    audio.setAttribute("aria-hidden", "true");
    audio.tabIndex = -1;
    row.append(audio);

    const button = row.querySelector(".songfy-play");
    const seek = row.querySelector(".songfy-seek");
    const current = row.querySelector(".songfy-current");
    const total = row.querySelector(".songfy-total");

    button.addEventListener("click", async () => {
      if (!audio.paused && !audio.ended) {
        audio.pause();
        if (activeAudio === audio) activeAudio = null;
        updateRow(row, audio, button, seek, current, total);
        return;
      }

      pauseOtherSongs(audio);
      activeAudio = audio;
      setError(row, "");
      try {
        await audio.play();
        updateRow(row, audio, button, seek, current, total);
      } catch (error) {
        if (activeAudio === audio) activeAudio = null;
        setError(row, "Song file not found. Please check the songs folder.");
        updateRow(row, audio, button, seek, current, total);
      }
    });

    audio.addEventListener("play", () => {
      pauseOtherSongs(audio);
      activeAudio = audio;
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("pause", () => {
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("timeupdate", () => {
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("loadedmetadata", () => {
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("durationchange", () => {
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("ended", () => {
      if (activeAudio === audio) activeAudio = null;
      audio.currentTime = 0;
      updateRow(row, audio, button, seek, current, total);
    });

    audio.addEventListener("error", () => {
      if (activeAudio === audio) activeAudio = null;
      setError(row, "Song file not found. Please check the songs folder.");
      updateRow(row, audio, button, seek, current, total);
    });

    seek.addEventListener("input", () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(seek.value) / 1000) * audio.duration;
        current.textContent = formatTime(audio.currentTime);
      }
    });

    list.append(row);
  });
})();
