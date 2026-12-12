document.addEventListener("DOMContentLoaded", function () {
  const canvas = document.getElementById("waveformCanvas");
  const ctx = canvas.getContext("2d");

  let audioContext = null;
  let analyser = null;
  // AI-GENERATED WITH Google Gemini (July 2026)
  // Prompt: Fix iOS audio swap issue by using AudioBufferSourceNode instead of HTML5 Audio.
  let bufferSource = null;
  // AI-GENERATED END
  let animationId = null;


  // AI-GENERATED WITH Google Gemini (July 2026)
  // Prompt: Implement a global unlockAudio function to unlock Web Audio API on first user interaction for iOS.
  const unlockAudio = () => {
    if (!audioContext) {
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    if (audioContext.state === "suspended") {
      audioContext.resume();
    }

    const buffer = audioContext.createBuffer(1, 1, 22050);
    const dummySource = audioContext.createBufferSource();
    dummySource.buffer = buffer;
    dummySource.connect(audioContext.destination);
    dummySource.start(0);

    const adVideo = document.getElementById("adVideo");
    if (adVideo) {
      adVideo.load();
    }

    document.body.removeEventListener("touchstart", unlockAudio);
    document.body.removeEventListener("click", unlockAudio);
  };

  document.body.addEventListener("touchstart", unlockAudio, { once: true });
  document.body.addEventListener("click", unlockAudio, { once: true });
  // AI-GENERATED END

  // AI-GENERATED WITH Claude (December 2026)
  // Prompt: Replace the linear waveform with a large, glowing circular visualizer for ad breaks,
  // made of many soft, woven strands (lime outside, cyan/blue inside) with 6-7 rounded corners.

  // Number of points around the circle (more = smoother but more expensive)
  const RING_POINTS = 180;

  // Number of raw audio samples that are mapped onto the circle.
  // ~1024 samples (≈23 ms) gives a few big "lobes" instead of a noisy spiky ring.
  const SAMPLE_WINDOW = 1024;

  // Many thin, semi-transparent strands together form one thick, soft band
  const STRAND_COUNT = 22;

  // Colors of the band from the inside to the outside: blue -> cyan -> lime
  const COLOR_STOPS = [
    [40, 110, 255],
    [25, 225, 230],
    [140, 255, 70],
  ];

  // Slowly moving base shape: overlapping waves around the circle.
  // k = how many bumps a wave has, so k = 6 and 7 give the soft 6-7 corners.
  const HARMONICS = [
    { k: 6, amp: 0.55, speed: 0.00035 },
    { k: 7, amp: 0.35, speed: -0.00025 },
    { k: 3, amp: 0.25, speed: 0.00015 },
  ];

  // Mixes the color for a strand: t = 0 innermost (blue), t = 1 outermost (lime)
  function strandColor(t, alpha) {
    const pos = t * (COLOR_STOPS.length - 1);
    const i = Math.min(Math.floor(pos), COLOR_STOPS.length - 2);
    const f = pos - i;
    const a = COLOR_STOPS[i];
    const b = COLOR_STOPS[i + 1];
    const rgb = a.map((v, c) => Math.round(v + (b[c] - v) * f));
    return `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${alpha.toFixed(2)})`;
  }

  // Every strand gets its own fixed random properties, so the strands
  // cross each other and look woven instead of like parallel lines
  const strands = [];
  for (let i = 0; i < STRAND_COUNT; i++) {
    const t = i / (STRAND_COUNT - 1);
    strands.push({
      t,
      scale: 0.78 + 0.26 * t + (Math.random() - 0.5) * 0.06, // radius relative to the base radius
      phase: (Math.random() - 0.5) * 1.6,                   // shift of the base shape -> crossings
      wobble: 0.6 + Math.random() * 0.8,                    // how strongly it follows the base shape
      shift: Math.floor(Math.random() * RING_POINTS),       // which part of the audio it uses
      spin: (Math.random() - 0.5) * 0.0004,                 // own slow rotation
      width: 0.8 + Math.random() * 1.8,
      color: strandColor(t, 0.22 + Math.random() * 0.33),
    });
  }

  let timeData = null; // reused buffers (no allocation per frame)
  let freqData = null;
  const samples = new Float32Array(RING_POINTS * 2);
  const target = new Float32Array(RING_POINTS);
  const smoothed = new Float32Array(RING_POINTS); // values from the previous frame
  const tmp = new Float32Array(RING_POINTS);
  const xs = new Float32Array(RING_POINTS);
  const ys = new Float32Array(RING_POINTS);
  let bassLevel = 0;
  let peakLevel = 0.1; // recent loudness, used for automatic gain
  let loudness = 0;    // 0 = silence, 1 = loud (after automatic gain)
  let adTitle = "";
  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = 1;

  // Offscreen canvases: the strands are drawn on "layer", then shrunk step by step
  // into the "bloom" canvases. Scaling them back up blurs them -> soft glow.
  // (works in every browser, unlike ctx.filter = "blur()", which older Safari lacks)
  const layer = document.createElement("canvas");
  const layerCtx = layer.getContext("2d");
  const blooms = [4, 8, 16].map((factor) => {
    const c = document.createElement("canvas");
    return { canvas: c, ctx: c.getContext("2d"), factor };
  });

  function resizeCanvas() {
    // AI-GENERATED WITH Google Gemini (July 2026)
    // Prompt: Add fallbacks to canvas sizing to prevent collapse on mobile devices.
    cssWidth = canvas.clientWidth || canvas.parentElement.clientWidth || 560;
    cssHeight = canvas.clientHeight || canvas.parentElement.clientHeight || 315;
    // AI-GENERATED END

    // Render at the real pixel density so everything stays sharp on retina displays
    dpr = window.devicePixelRatio || 1;
    canvas.width = layer.width = Math.round(cssWidth * dpr);
    canvas.height = layer.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels from here on

    for (const b of blooms) {
      b.canvas.width = Math.max(1, Math.ceil(cssWidth / b.factor));
      b.canvas.height = Math.max(1, Math.ceil(cssHeight / b.factor));
    }
  }

  window.addEventListener("resize", () => {
    if (animationId) resizeCanvas();
  });

  // Reads the audio and turns it into one offset value (about -1..1) per point on the circle
  function updateRingData() {
    const N = RING_POINTS;

    if (analyser) {
      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(freqData);

      // take 2N evenly spaced samples out of the first SAMPLE_WINDOW samples
      const windowLen = Math.min(SAMPLE_WINDOW, timeData.length);
      const step = windowLen / (2 * N);
      for (let i = 0; i < 2 * N; i++) {
        samples[i] = (timeData[Math.floor(i * step)] - 128) / 128; // -1..1
      }

      // A waveform does not start and end at the same value, so drawn around a
      // circle it would have a visible "jump". Cross-fade the second half into
      // the first half so the end flows seamlessly back into the start.
      let peak = 0;
      for (let i = 0; i < N; i++) {
        const t = i / N;
        target[i] = samples[i + N] * (1 - t) + samples[i] * t;
        peak = Math.max(peak, Math.abs(target[i]));
      }

      // Automatic gain: quiet speech and loud music should both move the ring nicely.
      // The peak rises fast and falls slowly; the lower limit stops pure noise from being blown up.
      peakLevel = peak > peakLevel ? peak : peakLevel * 0.985 + peak * 0.015;
      const gain = 1 / Math.max(peakLevel, 0.08);
      for (let i = 0; i < N; i++) target[i] *= gain;
      loudness += (Math.min(1, peak * gain) - loudness) * 0.15;

      // bass energy (lowest frequency bins) makes the whole ring "breathe"
      let bass = 0;
      const bassBins = 6;
      for (let i = 1; i <= bassBins; i++) bass += freqData[i];
      bassLevel += (bass / (bassBins * 255) - bassLevel) * 0.2;
    } else {
      target.fill(0); // no audio (yet): only the slowly moving base shape
      bassLevel *= 0.9;
      loudness *= 0.95;
    }

    // smooth over time: ease the previous frame towards the new values (fluid motion)
    for (let i = 0; i < N; i++) {
      smoothed[i] += (target[i] - smoothed[i]) * 0.3;
    }

    // smooth around the circle: moving average with wrap-around (soft, round lobes)
    for (let pass = 0; pass < 2; pass++) {
      for (let i = 0; i < N; i++) {
        tmp[i] =
          (smoothed[(i - 2 + N) % N] +
            smoothed[(i - 1 + N) % N] +
            smoothed[i] +
            smoothed[(i + 1) % N] +
            smoothed[(i + 2) % N]) / 5;
      }
      smoothed.set(tmp);
    }
  }

  // Draws one closed, smooth strand through all points (quadratic curves through midpoints)
  function drawStrand(c, cx, cy, baseRadius, strand, time) {
    const N = RING_POINTS;
    const rotation = time * strand.spin;
    // the base shape is always a bit visible and gets stronger when the audio is loud
    const shapeStrength = baseRadius * 0.1 * strand.wobble * (0.45 + 0.55 * loudness);
    const audioStrength = baseRadius * 0.14 * (0.5 + 0.5 * strand.t);
    const maxOffset = baseRadius * 0.3; // keep the ring inside the screen
    const radius = baseRadius * strand.scale * (1 + bassLevel * 0.08);

    for (let i = 0; i < N; i++) {
      const angle = (i / N) * Math.PI * 2 + rotation;

      let shape = 0;
      for (const h of HARMONICS) {
        shape += h.amp * Math.sin(h.k * angle + time * h.speed + strand.phase);
      }

      let offset = shape * shapeStrength + smoothed[(i + strand.shift) % N] * audioStrength;
      offset = Math.max(-maxOffset, Math.min(maxOffset, offset));

      const r = radius + offset;
      xs[i] = cx + Math.cos(angle) * r; // polar -> cartesian
      ys[i] = cy + Math.sin(angle) * r;
    }

    c.beginPath();
    c.moveTo((xs[N - 1] + xs[0]) / 2, (ys[N - 1] + ys[0]) / 2);
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      c.quadraticCurveTo(xs[i], ys[i], (xs[i] + xs[next]) / 2, (ys[i] + ys[next]) / 2);
    }
    c.closePath();
    c.strokeStyle = strand.color;
    c.lineWidth = strand.width;
    c.stroke();
  }

  function drawLabel(w, h) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0, 0, 0, 0.9)"; // keeps the text readable on top of the glow
    ctx.shadowBlur = 8;

    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(170, 240, 225, 0.85)";
    ctx.fillText("A D   B R E A K", w / 2, h - 32);

    if (adTitle) {
      ctx.font = "600 16px system-ui, sans-serif";
      ctx.fillStyle = "rgba(225, 240, 240, 0.95)";
      let title = adTitle;
      const maxWidth = w * 0.8;
      // shorten long titles with "…" so they never leave the screen
      while (title.length > 1 && ctx.measureText(title + "…").width > maxWidth) {
        title = title.slice(0, -1);
      }
      ctx.fillText(title === adTitle ? title : title + "…", w / 2, h - 12);
    }
    ctx.shadowBlur = 0;
  }

  function drawWaveform() {
    if (animationId) cancelAnimationFrame(animationId); // never run two loops at once
    resizeCanvas();

    function draw(time) {
      time = time || 0;
      const w = cssWidth;
      const h = cssHeight;
      const cx = w / 2;
      const cy = h * 0.46;
      const minDim = Math.min(w, h);
      // without audio the ring breathes slowly
      const idle = analyser ? 0 : Math.sin(time / 900) * 0.02;
      const baseRadius = minDim * 0.37 * (1 + idle);

      updateRingData();

      // 1) all strands on the offscreen layer (normal blending keeps the colors, no white-out)
      layerCtx.setTransform(1, 0, 0, 1, 0, 0);
      layerCtx.clearRect(0, 0, layer.width, layer.height);
      layerCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layerCtx.lineJoin = "round";
      for (const strand of strands) {
        drawStrand(layerCtx, cx, cy, baseRadius, strand, time);
      }

      // 2) glow: shrink the layer step by step (1/4, 1/8, 1/16 of the size)
      let source = layer;
      for (const b of blooms) {
        b.ctx.clearRect(0, 0, b.canvas.width, b.canvas.height);
        b.ctx.drawImage(source, 0, 0, b.canvas.width, b.canvas.height);
        source = b.canvas;
      }

      // 3) put everything together on the visible canvas
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#000";
      ctx.fillRect(0, 0, w, h);

      // dark blue shimmer on the inner edge of the ring
      const inner = ctx.createRadialGradient(cx, cy, baseRadius * 0.35, cx, cy, baseRadius * 0.85);
      inner.addColorStop(0, "rgba(10, 30, 120, 0)");
      inner.addColorStop(0.8, `rgba(20, 70, 230, ${0.16 + bassLevel * 0.15})`);
      inner.addColorStop(1, "rgba(20, 70, 230, 0)");
      ctx.fillStyle = inner;
      ctx.fillRect(0, 0, w, h);

      // "lighter" adds light: blurred copies (enlarged again) + the sharp strands on top
      ctx.globalCompositeOperation = "lighter";
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      const bloomAlpha = [0.5, 0.6, 0.75];
      blooms.forEach((b, i) => {
        ctx.globalAlpha = bloomAlpha[i] * (0.8 + 0.4 * loudness);
        ctx.drawImage(b.canvas, 0, 0, w, h);
      });
      ctx.globalAlpha = 1;
      ctx.drawImage(layer, 0, 0, w, h);

      ctx.globalCompositeOperation = "source-over";
      drawLabel(w, h);

      animationId = requestAnimationFrame(draw); // request next frame
    }
    animationId = requestAnimationFrame(draw);
  }
  // AI-GENERATED END

  // AI-GENERATED WITH Google Gemini (July 2026)
  // Prompt: Use fetch and AudioBufferSourceNode instead of HTML5 Audio to bypass iOS source swapping block.
  async function show(adBreak, audioUrl) {
    const adBreakOverlay = document.getElementById("adBreakOverlay");
    adBreakOverlay.classList.remove("hidden");

    document.getElementById("nowPlayingTitle").textContent = `${adBreak.AdBreakTitle}`;
    document.getElementById("nowPlayingSubmittedBy").textContent = `Submitted by: ${adBreak.SubmittedBy}`;

    // AI-GENERATED WITH Claude (December 2026)
    // Prompt: Start the circular visualizer immediately (idle circle while the audio loads).
    adTitle = adBreak.AdBreakTitle || "";
    drawWaveform();
    // AI-GENERATED END

    // AI-GENERATED WITH Google Gemini (July 2026)
    // Prompt: Use fetch and AudioBufferSourceNode instead of HTML5 Audio to bypass iOS source swapping block.
    try {
      if (!audioContext) {
        audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      if (audioContext.state === "suspended") {
        audioContext.resume();
      }

      const response = await fetch(audioUrl);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await audioContext.decodeAudioData(arrayBuffer);

      bufferSource = audioContext.createBufferSource(); 
      bufferSource.buffer = audioBuffer;

      analyser = audioContext.createAnalyser(); // analyser node
      // AI-GENERATED WITH Claude (December 2026)
      // Prompt: Use an analyser size that fits the circular visualizer.
      // 2048 samples ≈ 46 ms of audio: enough for the ring shape and reacts quickly.
      // (32768 was ~0.7 s per frame, which makes the visual lag behind the sound)
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8; // smooths the frequency data used for the bass pulse
      timeData = new Uint8Array(analyser.fftSize);
      freqData = new Uint8Array(analyser.frequencyBinCount);
      // AI-GENERATED END

      // connect: file -> Analyser for the wave -> Speaker
      bufferSource.connect(analyser); // connect source to analyser
      analyser.connect(audioContext.destination); // connect analyser to output

      // Ensures that the visualizer disappear after the audio ends and check if the audio was disconnected and does not have any errors
      bufferSource.onended = () => {
        socket.emit("adBreakOver");
      };

      
      bufferSource.start(0); // start playing audio (the ring now reacts to it)

    } catch (error) {
      console.error("Audio-Fetch fehlgeschlagen:", error);
      socket.emit("adBreakOver"); 
    }
  }
  // AI-GENERATED END

  function hide() {
    const adBreakOverlay = document.getElementById("adBreakOverlay");
    adBreakOverlay.classList.add("hidden");
    if (animationId) {
      cancelAnimationFrame(animationId); // stop animation
      animationId = null;
    }
    
    // AI-GENERATED WITH Google Gemini (July 2026)
    // Prompt: Cleanup bufferSource instead of HTML5 Audio.
    if (bufferSource) {
      try { bufferSource.stop(); } catch (e) {}
      bufferSource.disconnect();
      bufferSource = null;
    }
    // AI-GENERATED END
    // AI-GENERATED WITH Claude (December 2026)
    // Prompt: Reset the circular visualizer state when the ad break ends.
    if (analyser) {
      analyser.disconnect();
      analyser = null;
    }
    smoothed.fill(0);
    bassLevel = 0;
    peakLevel = 0.1;
    loudness = 0;
    adTitle = "";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // AI-GENERATED END
  }

  window.visualizer = { show, hide };
});