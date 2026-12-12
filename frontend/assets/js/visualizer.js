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
  // Prompt: Replace the linear waveform with a glowing circular audio visualizer for ad breaks.

  // Number of points around the circle (more = smoother but more expensive)
  const RING_POINTS = 160;

  // Number of raw audio samples that are mapped onto the circle.
  // ~1024 samples (≈23 ms) gives a few big "lobes" instead of a noisy spiky ring.
  const SAMPLE_WINDOW = 1024;

  // Three intertwined rings: each reads the same audio but shifted around the circle,
  // scaled differently and rotating in its own direction -> organic, layered look
  // (scale = ring radius relative to the base radius, outer lime -> inner blue)
  const RINGS = [
    { color: "rgba(170, 255, 90, 0.9)",  glow: "#6dff2e", width: 3.0, scale: 1.0,  gain: 1.0,  shift: 0,    spin:  0.00012 },
    { color: "rgba(60, 245, 210, 0.85)", glow: "#12d9b4", width: 2.6, scale: 0.94, gain: 0.85, shift: 0.33, spin: -0.00018 },
    { color: "rgba(60, 170, 255, 0.8)",  glow: "#1a7dff", width: 2.2, scale: 0.88, gain: 0.7,  shift: 0.66, spin:  0.00024 },
  ];

  let timeData = null; // reused buffers (no allocation per frame)
  let freqData = null;
  const samples = new Float32Array(RING_POINTS * 2);
  const target = new Float32Array(RING_POINTS);
  const smoothed = new Float32Array(RING_POINTS); // values from the previous frame
  const tmp = new Float32Array(RING_POINTS);
  let bassLevel = 0;
  let peakLevel = 0.1; // recent loudness, used for automatic gain
  let adTitle = "";
  let cssWidth = 0;
  let cssHeight = 0;

  function resizeCanvas() {
    // AI-GENERATED WITH Google Gemini (July 2026)
    // Prompt: Add fallbacks to canvas sizing to prevent collapse on mobile devices.
    cssWidth = canvas.clientWidth || canvas.parentElement.clientWidth || 560;
    cssHeight = canvas.clientHeight || canvas.parentElement.clientHeight || 315;
    // AI-GENERATED END

    // Render at the real pixel density so the glow stays sharp on retina displays
    const dpr = window.devicePixelRatio || 1;
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); // draw in CSS pixels from here on
  }

  window.addEventListener("resize", () => {
    if (animationId) resizeCanvas();
  });

  // Reads the audio and turns it into one offset value (-1..1) per point on the circle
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

      // Automatic gain: quiet speech and loud music should both deform the ring nicely.
      // The peak rises fast and falls slowly; the lower limit stops pure noise from being blown up.
      peakLevel = peak > peakLevel ? peak : peakLevel * 0.985 + peak * 0.015;
      const gain = 1 / Math.max(peakLevel, 0.08);
      for (let i = 0; i < N; i++) target[i] *= gain;

      // bass energy (lowest frequency bins) makes the whole ring "breathe"
      let bass = 0;
      const bassBins = 6;
      for (let i = 1; i <= bassBins; i++) bass += freqData[i];
      bassLevel += (bass / (bassBins * 255) - bassLevel) * 0.2;
    } else {
      target.fill(0); // no audio (yet): calm, perfect circle
      bassLevel *= 0.9;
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

  // Draws one closed, smooth ring through all points (quadratic curves through midpoints)
  function drawRing(cx, cy, baseRadius, amplitude, ring, time) {
    const N = RING_POINTS;
    const shift = Math.floor(ring.shift * N);
    const rotation = time * ring.spin;
    const maxOffset = baseRadius * 0.45; // keep the ring inside the screen

    const xs = new Array(N);
    const ys = new Array(N);
    for (let i = 0; i < N; i++) {
      const angle = (i / N) * Math.PI * 2 + rotation;
      let offset = smoothed[(i + shift) % N] * amplitude * ring.gain;
      offset = Math.max(-maxOffset, Math.min(maxOffset, offset));
      const r = baseRadius * ring.scale + offset;
      xs[i] = cx + Math.cos(angle) * r; // polar -> cartesian
      ys[i] = cy + Math.sin(angle) * r;
    }

    ctx.beginPath();
    ctx.moveTo((xs[N - 1] + xs[0]) / 2, (ys[N - 1] + ys[0]) / 2);
    for (let i = 0; i < N; i++) {
      const next = (i + 1) % N;
      ctx.quadraticCurveTo(xs[i], ys[i], (xs[i] + xs[next]) / 2, (ys[i] + ys[next]) / 2);
    }
    ctx.closePath();

    // outer glow
    ctx.shadowBlur = 16;
    ctx.shadowColor = ring.glow;
    ctx.strokeStyle = ring.color;
    ctx.lineWidth = ring.width;
    ctx.stroke();

    // bright thin core on top -> "neon tube" look
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.25)";
    ctx.lineWidth = ring.width * 0.3;
    ctx.stroke();
  }

  function drawLabel(w, h) {
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";

    ctx.font = "600 11px system-ui, sans-serif";
    ctx.fillStyle = "rgba(160, 255, 225, 0.75)";
    ctx.fillText("A D   B R E A K", w / 2, h - 32);

    if (adTitle) {
      ctx.font = "600 16px system-ui, sans-serif";
      ctx.fillStyle = "rgba(235, 255, 250, 0.9)";
      let title = adTitle;
      const maxWidth = w * 0.8;
      // shorten long titles with "…" so they never leave the screen
      while (title.length > 1 && ctx.measureText(title + "…").width > maxWidth) {
        title = title.slice(0, -1);
      }
      ctx.fillText(title === adTitle ? title : title + "…", w / 2, h - 12);
    }
  }

  function drawWaveform() {
    if (animationId) cancelAnimationFrame(animationId); // never run two loops at once
    resizeCanvas();

    // start from a fully black screen
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, cssWidth, cssHeight);

    function draw(time) {
      time = time || 0;
      const w = cssWidth;
      const h = cssHeight;
      const cx = w / 2;
      const cy = h * 0.44; // a bit above center, leaves room for the label
      const minDim = Math.min(w, h);

      updateRingData();

      // semi-transparent black instead of clearing -> previous frames fade out as glowing trails
      ctx.globalCompositeOperation = "source-over";
      ctx.shadowBlur = 0;
      ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
      ctx.fillRect(0, 0, w, h);

      // radius pulses with the bass; without audio it breathes slowly
      const idle = analyser ? 0 : Math.sin(time / 900) * 0.03;
      const baseRadius = minDim * 0.27 * (1 + bassLevel * 0.15 + idle);
      const amplitude = minDim * 0.09; // max deformation at full (auto-gained) level

      // soft halo behind the rings
      const halo = ctx.createRadialGradient(cx, cy, baseRadius * 0.7, cx, cy, baseRadius * 1.5);
      halo.addColorStop(0, "rgba(0, 0, 0, 0)");
      halo.addColorStop(0.45, `rgba(40, 255, 200, ${0.04 + bassLevel * 0.08})`);
      halo.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = halo;
      ctx.fillRect(0, 0, w, h);

      // "lighter" adds the colors where rings overlap -> they glow brighter
      ctx.globalCompositeOperation = "lighter";
      for (let r = RINGS.length - 1; r >= 0; r--) {
        drawRing(cx, cy, baseRadius, amplitude, RINGS[r], time);
      }

      ctx.globalCompositeOperation = "source-over";
      ctx.shadowBlur = 0;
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
    adTitle = "";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // AI-GENERATED END
  }

  window.visualizer = { show, hide };
});