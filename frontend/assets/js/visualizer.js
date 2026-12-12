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

  // AI-GENERATED WITH Antigravity / Gemini (December 2026)
  // Prompt: Implement a silky, volumetric glowing circular aurora visualizer for ad breaks
  // matching the design reference (nested translucent indigo -> blue -> cyan -> lime-mint
  // ribbons with ambient emerald halo and audio-reactive organic undulations).
  const AUDIO_BINS = 32; // power-of-two width for seamless REPEAT-wrapped WebGL1 texture
  const SAMPLE_WINDOW = 512;

  let timeData = null;
  let freqData = null;
  const rawSamples = new Float32Array(AUDIO_BINS * 2);
  const targetRing = new Float32Array(AUDIO_BINS);
  const smoothRing = new Float32Array(AUDIO_BINS);
  const tempRing = new Float32Array(AUDIO_BINS);
  const audioTexBytes = new Uint8Array(AUDIO_BINS * 4);

  let bassLevel = 0;
  let midLevel = 0;
  let highLevel = 0;
  let peakLevel = 0.1;
  let loudness = 0;
  let adTitle = "";
  let cssWidth = 0;
  let cssHeight = 0;
  let dpr = 1;

  // Offscreen WebGL canvas for smooth analytical plasma-silk ribbons (composited onto 2D canvas)
  const glCanvas = document.createElement("canvas");
  let glState = null;

  const VERT_SRC = `
    attribute vec2 aPos;
    varying vec2 vUv;
    void main() {
      vUv = aPos * 0.5 + 0.5;
      gl_Position = vec4(aPos, 0.0, 1.0);
    }
  `;

  const FRAG_SRC = `
    precision highp float;
    varying vec2 vUv;

    uniform vec2 uRes;
    uniform float uTime;
    uniform float uBass;
    uniform float uMid;
    uniform float uHigh;
    uniform float uLoudness;
    uniform sampler2D uAudioTex;

    const float TAU = 6.28318530718;

    float sampleAudio(float angle, float shift) {
      float u = fract((angle + shift) / TAU);
      return texture2D(uAudioTex, vec2(u, 0.5)).r * 2.0 - 1.0;
    }

    // Fast smooth falloff without expensive pow() (great on mobile GPUs & software WebGL)
    float softExp(float x) {
      return exp(-x * sqrt(max(x, 0.0)));
    }

    // Smooth organic wave contour with per-layer harmonic character + seamless circular audio wave
    float waveLayer(
      float a,
      float t,
      float phase,
      float speedMul,
      vec4 hWeights,
      float audioShift,
      float audioAmp
    ) {
      float w =
        hWeights.x * sin(6.0 * a + t * 0.34 * speedMul + phase) +
        hWeights.y * sin(5.0 * a - t * 0.25 * speedMul + phase * 1.65 + 1.15) +
        hWeights.z * sin(3.0 * a + t * 0.18 * speedMul - phase * 0.85 + 2.35) +
        hWeights.w * sin(7.0 * a - t * 0.29 * speedMul + phase * 2.15 + 0.55) +
        0.16 * sin(2.0 * a + t * 0.12 * speedMul + phase * 0.70);

      float audio = sampleAudio(a, audioShift);
      float shapeDrive = 0.76 + 0.40 * uLoudness + 0.24 * uMid;
      return w * 0.019 * shapeDrive + audio * audioAmp;
    }

    // Asymmetric luminous silk ribbon: sharp glowing ridge + deep inward veil + soft outward glow
    vec3 drawRibbon(
      float d,
      float coreW,
      float inW,
      float outW,
      vec3 coreCol,
      vec3 veilInCol,
      vec3 glowOutCol,
      float coreAmp,
      float veilInAmp,
      float glowOutAmp
    ) {
      float dc = d / coreW;
      float crest = exp(-dc * dc);
      float inward = d < 0.0 ? softExp(-d / inW) : 0.0;
      float outward = d > 0.0 ? softExp(d / outW) : softExp(-d / (outW * 0.55));
      return coreCol * (crest * coreAmp)
           + veilInCol * (inward * veilInAmp)
           + glowOutCol * (outward * glowOutAmp);
    }

    void main() {
      // Center slightly above vertical midpoint so AD BREAK label sits cleanly underneath
      vec2 frag = vUv * uRes;
      vec2 center = vec2(uRes.x * 0.5, uRes.y * 0.548); // WebGL y=0 is bottom -> top y = 0.452
      vec2 p = (frag - center) / uRes.y;

      float r = length(p);

      // Early exit for pure-black outer margins of the 16:9 screen
      if (r > 0.68) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      float a = atan(p.y, p.x);
      float t = uTime;

      // Gentle breathing with idle motion + bass pulse
      float breath = 1.0 + sin(t * 1.05) * 0.009 + uBass * 0.035;
      float audioBase = 0.025 + 0.014 * uLoudness;

      // 5 nested overlapping organic wave contours (inner violet-indigo -> smoky blue -> cyan -> aqua -> outer lime)
      float w0 = waveLayer(a, t, 0.35,  0.80, vec4(0.32, 0.48, 0.42, 0.14), 0.2, audioBase * 0.50);
      float w1 = waveLayer(a, t, 1.65, -0.92, vec4(0.45, 0.36, 0.32, 0.22), 1.4, audioBase * 0.68);
      float w2 = waveLayer(a, t, 2.90,  1.04, vec4(0.50, 0.32, 0.24, 0.26), 2.7, audioBase * 0.85);
      float w3 = waveLayer(a, t, 4.15, -1.08, vec4(0.44, 0.42, 0.28, 0.20), 4.0, audioBase * 0.92);
      float w4 = waveLayer(a, t, 5.20,  0.88, vec4(0.56, 0.34, 0.26, 0.24), 5.1, audioBase * 0.78);

      float r0 = (0.250 + w0) * breath;
      float r1 = (0.292 + w1) * breath;
      float r2 = (0.324 + w2) * breath;
      float r3 = (0.354 + w3) * breath;
      float r4 = (0.390 + w4) * breath;

      float d0 = r - r0;
      float d1 = r - r1;
      float d2 = r - r2;
      float d3 = r - r3;
      float d4 = r - r4;

      // Subtle caustic sheen: outward wave crests catch slightly more light, like moving silk/glass
      float sheen2 = 0.86 + 0.26 * smoothstep(-0.025, 0.025, w2);
      float sheen3 = 0.86 + 0.26 * smoothstep(-0.025, 0.025, w3);
      float sheen4 = 0.90 + 0.20 * smoothstep(-0.025, 0.025, w4);

      vec3 col = vec3(0.0);

      // 1) Wide, dreamy outer emerald-teal atmospheric halo surrounding the circle
      float outerDist = max(d4, 0.0);
      float haloWide = softExp(outerDist / 0.130);
      float haloMid  = softExp(outerDist / 0.050);
      float outerMask = smoothstep(0.20, 0.36, r);
      float haloPulse = 0.92 + 0.24 * uBass + 0.14 * uLoudness;
      col += vec3(0.005, 0.27, 0.24) * haloWide * outerMask * 0.76 * haloPulse;
      col += vec3(0.04, 0.56, 0.37) * haloMid * outerMask * 0.58 * haloPulse;

      // 2) Deep velvety midnight indigo-violet inside the inner wall, fading to pure black at center
      float coreVoid = smoothstep(0.055, 0.225, r);
      float innerChamber = d0 < 0.0 ? softExp(-d0 / 0.110) : softExp(d0 / 0.045);
      col += vec3(0.11, 0.09, 0.54) * innerChamber * coreVoid * (0.64 + 0.28 * uBass);

      // 3) Innermost indigo-violet silk contour (subtle periwinkle-violet crest)
      col += drawRibbon(
        d0,
        0.0105, 0.050, 0.028,
        vec3(0.36, 0.34, 0.96), // rich indigo-violet ridge
        vec3(0.13, 0.11, 0.58), // deep violet-indigo inward veil
        vec3(0.09, 0.20, 0.68), // royal blue outward blend
        0.52, 0.30, 0.16
      ) * coreVoid;

      // 4) Soft, smoky electric-blue transitional veil (bridges indigo into cyan without harsh wire lines)
      col += drawRibbon(
        d1,
        0.0185, 0.048, 0.036,
        vec3(0.12, 0.42, 0.96), // soft cobalt-blue fold
        vec3(0.07, 0.18, 0.64), // deep indigo-blue inward mist
        vec3(0.03, 0.38, 0.74), // ocean-blue outward blend
        0.36, 0.26, 0.20
      );

      // 5) Crisp cerulean-cyan flowing silk fold
      col += drawRibbon(
        d2,
        0.0090, 0.042, 0.028,
        vec3(0.02, 0.84, 1.00), // crisp electric cyan ridge
        vec3(0.02, 0.36, 0.68), // deep cerulean inward silk
        vec3(0.02, 0.56, 0.72), // cyan-teal outward mist
        0.84 * sheen2, 0.30, 0.22
      );

      // 6) Bright turquoise-aqua overlapping fold
      col += drawRibbon(
        d3,
        0.0086, 0.040, 0.026,
        vec3(0.08, 0.98, 0.92), // vibrant turquoise-aqua ridge
        vec3(0.02, 0.52, 0.64), // rich teal inward veil
        vec3(0.08, 0.74, 0.60), // mint-teal outward glow
        0.96 * sheen3, 0.32, 0.25
      );

      // 7) Outermost luminous lime-chartreuse crest (bold, juicy green-lime rim)
      float rimShimmer = (1.0 + 0.18 * uHigh + 0.14 * uLoudness) * sheen4;
      col += drawRibbon(
        d4,
        0.0084, 0.038, 0.029,
        vec3(0.52, 1.00, 0.38), // saturated luminous chartreuse-lime ridge
        vec3(0.08, 0.72, 0.50), // emerald-turquoise inward veil
        vec3(0.18, 0.90, 0.36), // vivid lime-emerald outward glow
        1.34 * rimShimmer, 0.33, 0.42
      );

      // Crisp warm lime-mint core highlight right along the outer ridge (never flat white)
      float d4Hot = d4 / 0.0038;
      float hotRim = exp(-d4Hot * d4Hot);
      col += vec3(0.76, 1.00, 0.58) * hotRim * (0.46 * rimShimmer);

      // Gentle highlight compression that preserves rich saturation (avoids pastel white-out)
      col = col / (1.0 + col * 0.52);

      gl_FragColor = vec4(col, 1.0);
    }
  `;

  function initWebGL() {
    const gl =
      glCanvas.getContext("webgl", { alpha: false, antialias: false, powerPreference: "high-performance" }) ||
      glCanvas.getContext("experimental-webgl", { alpha: false, antialias: false });
    if (!gl) return null;

    function compile(type, src) {
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        console.warn("Visualizer shader compile failed:", gl.getShaderInfoLog(sh));
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    const vs = compile(gl.VERTEX_SHADER, VERT_SRC);
    const fs = compile(gl.FRAGMENT_SHADER, FRAG_SRC);
    if (!vs || !fs) return null;

    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      console.warn("Visualizer shader link failed:", gl.getProgramInfoLog(prog));
      return null;
    }
    gl.useProgram(prog);

    const buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(prog, "aPos");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // 32x1 REPEAT-wrapped texture carrying the smoothed circular audio wave
    const tex = gl.createTexture();
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    audioTexBytes.fill(128);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, AUDIO_BINS, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, audioTexBytes);

    gl.uniform1i(gl.getUniformLocation(prog, "uAudioTex"), 0);

    return {
      gl,
      tex,
      uRes: gl.getUniformLocation(prog, "uRes"),
      uTime: gl.getUniformLocation(prog, "uTime"),
      uBass: gl.getUniformLocation(prog, "uBass"),
      uMid: gl.getUniformLocation(prog, "uMid"),
      uHigh: gl.getUniformLocation(prog, "uHigh"),
      uLoudness: gl.getUniformLocation(prog, "uLoudness"),
    };
  }

  glState = initWebGL();

  function resizeCanvas() {
    // AI-GENERATED WITH Google Gemini (July 2026)
    // Prompt: Add fallbacks to canvas sizing to prevent collapse on mobile devices.
    cssWidth = canvas.clientWidth || canvas.parentElement.clientWidth || 560;
    cssHeight = canvas.clientHeight || canvas.parentElement.clientHeight || 315;
    // AI-GENERATED END

    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(cssWidth * dpr);
    canvas.height = Math.round(cssHeight * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Render shader at crisp 1x CSS pixels (plasma glow upscales silkily while staying fast on every GPU)
    const glScale = Math.min(dpr, 1.25);
    glCanvas.width = Math.max(1, Math.round(cssWidth * glScale));
    glCanvas.height = Math.max(1, Math.round(cssHeight * glScale));
    if (glState) {
      glState.gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    }
  }

  window.addEventListener("resize", () => {
    if (animationId) resizeCanvas();
  });

  function updateAudioState() {
    const N = AUDIO_BINS;

    if (analyser && timeData && freqData) {
      analyser.getByteTimeDomainData(timeData);
      analyser.getByteFrequencyData(freqData);

      // Extract 2N evenly spaced samples and cross-fade halves for seamless 360-degree wrap
      const winLen = Math.min(SAMPLE_WINDOW, timeData.length);
      const step = winLen / (2 * N);
      for (let i = 0; i < 2 * N; i++) {
        rawSamples[i] = (timeData[Math.floor(i * step)] - 128) / 128;
      }

      let peak = 0;
      for (let i = 0; i < N; i++) {
        const f = i / N;
        targetRing[i] = rawSamples[i + N] * (1 - f) + rawSamples[i] * f;
        peak = Math.max(peak, Math.abs(targetRing[i]));
      }

      // Automatic gain control so speech and music drive the ribbons consistently
      peakLevel = peak > peakLevel ? peak : peakLevel * 0.985 + peak * 0.015;
      const gain = 1 / Math.max(peakLevel, 0.075);
      for (let i = 0; i < N; i++) {
        targetRing[i] = Math.max(-1, Math.min(1, targetRing[i] * gain));
      }
      loudness += (Math.min(1, peak * gain) - loudness) * 0.16;

      // Frequency bands: bass (breathing/halo), mids (voice/body), highs (outer crest shimmer)
      let bassSum = 0;
      for (let i = 1; i <= 8; i++) bassSum += freqData[i];
      bassLevel += (bassSum / (8 * 255) - bassLevel) * 0.2;

      let midSum = 0;
      for (let i = 9; i <= 75; i++) midSum += freqData[i];
      midLevel += (midSum / (67 * 255) - midLevel) * 0.2;

      let highSum = 0;
      for (let i = 76; i <= 200; i++) highSum += freqData[i];
      highLevel += (highSum / (125 * 255) - highLevel) * 0.22;
    } else {
      targetRing.fill(0);
      bassLevel *= 0.92;
      midLevel *= 0.92;
      highLevel *= 0.92;
      loudness *= 0.94;
    }

    // Temporal smoothing
    for (let i = 0; i < N; i++) {
      smoothRing[i] += (targetRing[i] - smoothRing[i]) * 0.24;
    }

    // Spatial circular smoothing (3 passes) so audio undulations stay silky and never jagged
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < N; i++) {
        tempRing[i] =
          smoothRing[(i - 2 + N) % N] * 0.12 +
          smoothRing[(i - 1 + N) % N] * 0.23 +
          smoothRing[i] * 0.30 +
          smoothRing[(i + 1) % N] * 0.23 +
          smoothRing[(i + 2) % N] * 0.12;
      }
      smoothRing.set(tempRing);
    }
  }

  // Fallback 2D renderer used only if WebGL is unavailable on the device
  function drawFallback2D(w, h, t) {
    const cx = w * 0.5;
    const cy = h * 0.448;
    const breath = 1 + Math.sin(t * 1.05) * 0.01 + bassLevel * 0.036;

    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, w, h);

    // Outer emerald-teal ambient halo
    const outerHalo = ctx.createRadialGradient(cx, cy, h * 0.22, cx, cy, h * 0.58);
    outerHalo.addColorStop(0, "rgba(0, 0, 0, 0)");
    outerHalo.addColorStop(0.55, `rgba(12, 170, 145, ${0.22 + bassLevel * 0.12})`);
    outerHalo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = outerHalo;
    ctx.fillRect(0, 0, w, h);

    // Inner indigo glow
    const innerGlow = ctx.createRadialGradient(cx, cy, h * 0.08, cx, cy, h * 0.30);
    innerGlow.addColorStop(0, "rgba(0, 0, 0, 0)");
    innerGlow.addColorStop(0.75, `rgba(40, 52, 190, ${0.32 + bassLevel * 0.15})`);
    innerGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = innerGlow;
    ctx.fillRect(0, 0, w, h);

    const bands = [
      { r: 0.27, phase: 0.3, speed: 0.85, color: "rgba(95, 105, 255, 0.55)", glow: "rgba(55, 68, 240, 0.35)", lw: 5 },
      { r: 0.31, phase: 1.5, speed: -0.95, color: "rgba(45, 135, 255, 0.60)", glow: "rgba(25, 115, 240, 0.35)", lw: 6 },
      { r: 0.34, phase: 2.7, speed: 1.05, color: "rgba(20, 225, 255, 0.72)", glow: "rgba(10, 185, 235, 0.40)", lw: 6 },
      { r: 0.37, phase: 4.1, speed: -1.1, color: "rgba(50, 255, 235, 0.80)", glow: "rgba(15, 220, 200, 0.42)", lw: 5 },
      { r: 0.41, phase: 5.2, speed: 0.9, color: "rgba(190, 255, 165, 0.95)", glow: "rgba(85, 255, 130, 0.55)", lw: 4 },
    ];

    ctx.globalCompositeOperation = "lighter";
    const pts = 96;
    for (const band of bands) {
      ctx.beginPath();
      for (let i = 0; i <= pts; i++) {
        const a = (i / pts) * Math.PI * 2;
        const wv =
          0.48 * Math.sin(6 * a + t * 0.36 * band.speed + band.phase) +
          0.34 * Math.sin(5 * a - t * 0.27 * band.speed + band.phase * 1.7 + 1.1) +
          0.24 * Math.sin(3 * a + t * 0.19 * band.speed - band.phase * 0.9 + 2.4);
        const audio = smoothRing[Math.floor(((i % pts) / pts) * AUDIO_BINS)];
        const rad = h * (band.r + wv * 0.017 * (0.72 + 0.42 * loudness) + audio * 0.025) * breath;
        const x = cx + Math.cos(a) * rad;
        const y = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.lineWidth = band.lw * 3.2;
      ctx.strokeStyle = band.glow;
      ctx.stroke();
      ctx.lineWidth = band.lw;
      ctx.strokeStyle = band.color;
      ctx.stroke();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  function drawTrackedText(text, cx, y, tracking) {
    const chars = Array.from(text);
    const widths = chars.map((ch) => ctx.measureText(ch).width);
    const total = widths.reduce((sum, w) => sum + w, 0) + tracking * Math.max(0, chars.length - 1);
    let x = cx - total / 2;
    ctx.textAlign = "left";
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], x, y);
      x += widths[i] + tracking;
    }
    ctx.textAlign = "center";
  }

  function drawLabel(w, h) {
    ctx.save();
    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0, 0, 0, 0.85)";
    ctx.shadowBlur = 7;

    ctx.font = "600 10.5px system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    ctx.fillStyle = "rgba(170, 212, 206, 0.82)";
    drawTrackedText("AD BREAK", w / 2, h - 26, 2.0);

    if (adTitle) {
      ctx.font = "500 15px system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
      ctx.fillStyle = "rgba(218, 228, 228, 0.90)";
      let title = adTitle;
      const maxWidth = w * 0.8;
      while (title.length > 1 && ctx.measureText(title + "…").width > maxWidth) {
        title = title.slice(0, -1);
      }
      ctx.fillText(title === adTitle ? title : title + "…", w / 2, h - 9);
    }
    ctx.restore();
  }

  function drawWaveform() {
    if (animationId) cancelAnimationFrame(animationId);
    resizeCanvas();

    function draw(now) {
      const t = (now || 0) * 0.001;
      const w = cssWidth;
      const h = cssHeight;

      updateAudioState();

      if (glState) {
        const { gl, tex, uRes, uTime, uBass, uMid, uHigh, uLoudness } = glState;
        for (let i = 0; i < AUDIO_BINS; i++) {
          const v = Math.max(0, Math.min(255, Math.round((smoothRing[i] * 0.5 + 0.5) * 255)));
          const off = i * 4;
          audioTexBytes[off] = v;
          audioTexBytes[off + 1] = v;
          audioTexBytes[off + 2] = v;
          audioTexBytes[off + 3] = 255;
        }
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, AUDIO_BINS, 1, gl.RGBA, gl.UNSIGNED_BYTE, audioTexBytes);

        gl.uniform2f(uRes, glCanvas.width, glCanvas.height);
        gl.uniform1f(uTime, t);
        gl.uniform1f(uBass, bassLevel);
        gl.uniform1f(uMid, midLevel);
        gl.uniform1f(uHigh, highLevel);
        gl.uniform1f(uLoudness, loudness);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

        ctx.globalCompositeOperation = "source-over";
        ctx.globalAlpha = 1;
        ctx.drawImage(glCanvas, 0, 0, w, h);
      } else {
        drawFallback2D(w, h, t);
      }

      drawLabel(w, h);
      animationId = requestAnimationFrame(draw);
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

    // AI-GENERATED WITH Antigravity / Gemini (December 2026)
    // Prompt: Start the aurora visualizer immediately so the idle ring renders while audio fetches.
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
      // AI-GENERATED WITH Antigravity / Gemini (December 2026)
      // Prompt: Use 2048 FFT size (~46ms window) for responsive real-time audio visualization.
      analyser.fftSize = 2048;
      analyser.smoothingTimeConstant = 0.8;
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

      bufferSource.start(0); // start playing audio (visualizer is already running and now reacts)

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

    // AI-GENERATED WITH Antigravity / Gemini (December 2026)
    // Prompt: Reset visualizer audio state when the ad break ends.
    if (analyser) {
      analyser.disconnect();
      analyser = null;
    }
    smoothRing.fill(0);
    targetRing.fill(0);
    bassLevel = 0;
    midLevel = 0;
    highLevel = 0;
    peakLevel = 0.1;
    loudness = 0;
    adTitle = "";
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // AI-GENERATED END
  }

  window.visualizer = { show, hide };
});