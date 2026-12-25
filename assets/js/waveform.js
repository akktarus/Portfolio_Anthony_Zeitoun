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

    const redraw = function () {
      draw(canvas, audio.duration ? audio.currentTime / audio.duration : 0);
    };
    redraw();

    button.addEventListener("click", function () {
      if (audio.paused) audio.play();
      else audio.pause();
    });
    audio.addEventListener("play", function () { button.setAttribute("aria-pressed", "true"); });
    audio.addEventListener("pause", function () { button.setAttribute("aria-pressed", "false"); });
    audio.addEventListener("timeupdate", redraw);
    audio.addEventListener("loadedmetadata", redraw);

    canvas.addEventListener("click", function (e) {
      const rect = canvas.getBoundingClientRect();
      const x = (e.clientX - rect.left) / rect.width;
      if (audio.duration) audio.currentTime = x * audio.duration;
      if (audio.paused) audio.play();
    });

    canvas._redraw = redraw;
  });

  window.addEventListener("resize", function () {
    canvases.forEach(function (c) { c._redraw ? c._redraw() : draw(c); });
  });
})();
