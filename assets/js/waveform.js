// Draws the sound waveforms and runs the small audio player.
// A waveform is a <canvas class="wave" data-wave="rendu3">.
// If it sits in a .listen block with an <audio> and a .play button,
// the waveform becomes a player: click to play, click on the wave to seek.

(function () {
  const css = getComputedStyle(document.documentElement);
  const INK = css.getPropertyValue("--ink").trim();
  const SIGNAL = css.getPropertyValue("--blue").trim();

  function draw(canvas, progress) {
    const peaks = (window.WAVEFORMS || {})[canvas.dataset.wave];
    if (!peaks) return;
    const ratio = window.devicePixelRatio || 1;
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    canvas.width = Math.round(w * ratio);
    canvas.height = Math.round(h * ratio);
    const ctx = canvas.getContext("2d");
    ctx.scale(ratio, ratio);
    ctx.clearRect(0, 0, w, h);

    const bar = 2;
    const gap = 2;
    const count = Math.floor(w / (bar + gap));
    const mid = h / 2;
    for (let i = 0; i < count; i++) {
      const v = peaks[Math.floor((i / count) * peaks.length)];
      const half = Math.max(1, v * (h / 2 - 2));
      const played = progress !== undefined && i / count < progress;
      // Static waveform: ink. Player: the part already heard is violet.
      ctx.fillStyle = played ? SIGNAL : INK;
      ctx.globalAlpha = progress !== undefined && !played ? 0.35 : 1;
      ctx.fillRect(i * (bar + gap), mid - half, bar, half * 2);
    }
    ctx.globalAlpha = 1;
  }

  const canvases = Array.from(document.querySelectorAll("canvas.wave"));

  canvases.forEach(function (canvas) {
    const block = canvas.closest(".listen");
    const audio = block && block.querySelector("audio");
    const button = block && block.querySelector(".play");

    if (!audio || !button) {
      draw(canvas);
      return;
    }

    // The name of the track, taken from the play button ("Play Radio story").
    const name = (button.getAttribute("aria-label") || "the sound").replace(/^Play\s+/i, "");

    // Elapsed / total time, shown next to the waveform.
    const time = document.createElement("span");
    time.className = "time";
    time.setAttribute("aria-hidden", "true"); // the slider below already says it
    block.appendChild(time);

    // Loading and error messages, read out by screen readers.
    const status = document.createElement("p");
    status.className = "status";
    status.setAttribute("role", "status");
    block.appendChild(status);

    // The waveform is also a slider: Tab to it, then arrows move 5 seconds.
    canvas.setAttribute("tabindex", "0");
    canvas.setAttribute("role", "slider");
    canvas.setAttribute("aria-label", "Position in " + name);
    canvas.setAttribute("aria-valuemin", "0");

    const clock = function (s) {
      if (!isFinite(s)) return "0:00";
      const m = Math.floor(s / 60);
      const r = Math.floor(s % 60);
      return m + ":" + (r < 10 ? "0" : "") + r;
    };

    const redraw = function () {
      const total = audio.duration;
      draw(canvas, total ? audio.currentTime / total : 0);
      time.textContent = clock(audio.currentTime) + " / " + clock(total);
      canvas.setAttribute("aria-valuemax", String(Math.round(total || 0)));
      canvas.setAttribute("aria-valuenow", String(Math.round(audio.currentTime)));
      canvas.setAttribute("aria-valuetext", clock(audio.currentTime) + " of " + clock(total));
    };
    redraw();

    const showError = function () {
      status.textContent = "The sound could not load. ";
      const link = document.createElement("a");
      link.href = audio.currentSrc || audio.getAttribute("src");
      link.textContent = "Open the sound file";
      status.appendChild(link);
    };

    const play = function () {
      // Not loaded enough yet: say so, instead of a button that seems dead.
      if (audio.readyState < 3) status.textContent = "Loading…";
      const p = audio.play();
      if (p && p.catch) p.catch(function () { if (audio.error) showError(); else status.textContent = ""; });
    };

    button.addEventListener("click", function () {
      if (audio.paused) play();
      else audio.pause();
    });
    audio.addEventListener("play", function () { button.setAttribute("aria-pressed", "true"); });
    audio.addEventListener("pause", function () { button.setAttribute("aria-pressed", "false"); });
    audio.addEventListener("waiting", function () { status.textContent = "Loading…"; });
    audio.addEventListener("playing", function () { status.textContent = ""; });
    audio.addEventListener("error", showError);
    audio.addEventListener("timeupdate", redraw);
    audio.addEventListener("loadedmetadata", redraw);

    const seekTo = function (seconds) {
      if (!audio.duration) return;
      audio.currentTime = Math.min(Math.max(seconds, 0), audio.duration);
      redraw();
    };

    canvas.addEventListener("click", function (e) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      seekTo(x * audio.duration);
      if (audio.paused) play();
    });

    canvas.addEventListener("keydown", function (e) {
      const step = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key];
      if (step !== undefined) seekTo(audio.currentTime + step);
      else if (e.key === "Home") seekTo(0);
      else if (e.key === "End") seekTo(audio.duration);
      else if (e.key === " " || e.key === "Enter") { audio.paused ? play() : audio.pause(); }
      else return;
      e.preventDefault();
    });

    canvas._redraw = redraw;
  });

  window.addEventListener("resize", function () {
    canvases.forEach(function (c) { c._redraw ? c._redraw() : draw(c); });
  });
})();
