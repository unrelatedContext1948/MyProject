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
  // matching DOCS/screenshots/zielbild.png (translucent cobalt -> petrol -> cyan/turquoise ->
  // luminous lime-mint folded silk layers, separate emerald-teal outer halo, deep black center).
  const AUDIO_BINS = 32; // power-of-two width for seamless REPEAT-wrapped WebGL1 texture
  const SAMPLE_WINDOW = 512;
  const TAU = Math.PI * 2;

  let timeData = null;
  let freqData = null;
  const rawSamples = new Float32Array(AUDIO_BINS * 2);
  const targetRing = new Float32Array(AUDIO_BINS);
  const temporalRing = new Float32Array(AUDIO_BINS);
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
  let startTime = null;
  let lastFrameTime = null;
  let lastFallbackDraw = -Infinity;

  // Offscreen WebGL canvas for smooth analytical aurora-silk rendering (composited onto 2D canvas)
  const glCanvas = document.createElement("canvas");
  let glState = null;

  // Offscreen 2D distance-field fallback buffer (used only if WebGL is unavailable)
  const ANGLE_STEPS = 512;
  const fbCanvas = document.createElement("canvas");
  const fbCtx = fbCanvas.getContext("2d");
  const fbRadii = {
    I: new Float32Array(ANGLE_STEPS),
    B: new Float32Array(ANGLE_STEPS),
    T: new Float32Array(ANGLE_STEPS),
    C: new Float32Array(ANGLE_STEPS),
    R: new Float32Array(ANGLE_STEPS),
    vB: new Float32Array(ANGLE_STEPS),
    vT: new Float32Array(ANGLE_STEPS),
    vI: new Float32Array(ANGLE_STEPS),
    vC: new Float32Array(ANGLE_STEPS),
    k: new Float32Array(ANGLE_STEPS),
  };
  let fbWidth = 0;
  let fbHeight = 0;
  let fbImageData = null;
  let fbR = null;
  let fbAngleIdx = null;
  let fbAngleFrac = null;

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

    // Continuous asymmetric Gaussian falloff (eliminates hard ridge discontinuities)
    float g(float d, float wi, float wo) {
      float q = d / (d < 0.0 ? wi : wo);
      return exp(-q * q);
    }

    // Translucent silk material body (source-over mix) + local specular light crest
    vec3 fold(
      vec3 c,
      float d,
      vec3 w,
      vec3 dye,
      vec3 light,
      float amp,
      float v
    ) {
      float q = d / (0.72 + 0.50 * v);
      c = mix(c, dye, v * g(q, w.x, w.y));
      return c + light * (amp * v * g(q, w.z, w.z));
    }

    // Hue-preserving highlight compression on 0-255 calibrated RGB values
    vec3 tone(vec3 c) {
      c /= 255.0;
      float m = max(c.r, max(c.g, c.b));
      if (m <= 0.90) {
        return c;
      }
      return c * ((1.0 - 0.10 * exp(-(m - 0.90) / 0.10)) / m);
    }

    void main() {
      // Center vertically near 49% from top (WebGL y=0 is bottom -> 0.510)
      vec2 p = (vUv - vec2(0.500, 0.510)) * uRes / uRes.y;
      float r = length(p);

      // Early exit for deep black center pinpoint and outer margins
      if (r <= 0.018 || r > 0.68) {
        gl_FragColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
      }

      float a = atan(p.y, p.x);
      float t = uTime;
      float z = a + 0.045 * t;

      // Shared coherent audio deformation (neutral at silence, smooth organic drive with audio)
      float b =
        0.002 * sin(1.05 * t) +
        0.010 * uBass +
        0.012 * sampleAudio(a, 0.0);
      float D = 1.0 + 0.14 * uMid + 0.08 * uLoudness;

      // Outer lime-mint contour (strong 2nd/4th/6th/7th harmonics for organic fluid envelope)
      float R =
        0.421 + b +
        0.011 * cos(2.0 * a) -
        0.006 * sin(4.0 * z + 1.10) +
        0.010 * sin(6.0 * z + 1.93) +
        0.009 * sin(7.0 * a - 0.19 * t - 2.67);

      // Gently cradle the lower contour above the AD BREAK label
      float e = max(0.0, -sin(a) * R - 0.394);
      R -= e * e / (e + 0.010);

      // Inner cobalt wall with pronounced 2nd/3rd/4th harmonics
      float I = 0.270 + b + D * (
        0.010 * sin(2.0 * z + 0.65) +
        0.016 * sin(3.0 * z + 0.59) +
        0.015 * sin(4.0 * a - 0.14 * t + 3.13) +
        0.006 * sin(5.0 * z + 1.07)
      );

      // Dominant turquoise-cyan fold clamped cleanly between inner wall and outer rim
      float C = 0.355 + b + D * (
        0.009 * cos(2.0 * a) +
        0.015 * sin(3.0 * z + 1.27) +
        0.015 * sin(5.0 * a - 0.16 * t + 2.11) +
        0.015 * sin(7.0 * z) +
        0.009 * sin(8.0 * a - 0.17 * t - 1.46)
      );
      C = clamp(C, I + 0.024, R - 0.012);

      // Geometrically coupled intermediate folds (local braiding & controlled crossings)
      float B = mix(I, C, 0.43 + 0.17 * sin(5.0 * z + 0.6));
      float T = clamp(
        C - 0.022 +
        0.028 * sin(4.0 * z - 1.1) +
        0.008 * sin(6.0 * a - 0.24 * t),
        I + 0.010,
        R - 0.016
      );

      // Deep midnight-blue interior gradient (no violet cast) -> petrol transition
      float x = min(r / 0.270, 1.0);
      vec3 c = vec3(
        16.0 * x * x,
        35.0 * x * x,
        78.0 * x * sqrt(x)
      );
      c = mix(c, vec3(11.0, 38.0, 78.0), smoothstep(-0.005, 0.036, r - I));
      c = mix(c, vec3(0.0, 103.0, 116.0), smoothstep(I + 0.010, max(I + 0.045, C), r));

      // Translucent silk folds with angle-modulated width & visibility
      float s = 0.30 * t;

      // Smoky cobalt fold
      c = fold(
        c, r - B,
        vec3(0.038, 0.019, 0.008),
        vec3(12.0, 48.0, 97.0),
        vec3(8.0, 43.0, 59.0),
        0.72,
        0.68 + 0.32 * sin(5.0 * a + 2.1 + s)
      );

      // Deep cyan-petrol fold
      c = fold(
        c, r - T,
        vec3(0.033, 0.023, 0.006),
        vec3(0.0, 122.0, 147.0),
        vec3(0.0, 86.0, 79.0),
        0.86,
        0.68 + 0.32 * sin(4.0 * a + 1.3 + s)
      );

      // Inner cobalt-blue silk reflection
      c = fold(
        c, r - I,
        vec3(0.023, 0.014, 0.006),
        vec3(26.0, 39.0, 100.0),
        vec3(42.0, 57.0, 84.0),
        1.0,
        0.68 + 0.32 * sin(3.0 * a + 1.1 + s)
      );

      // Main turquoise-aqua silk fold
      c = fold(
        c, r - C,
        vec3(0.035, 0.023, 0.006),
        vec3(0.0, 153.0, 151.0),
        vec3(0.0, 106.0, 96.0),
        1.0,
        0.82 + 0.18 * sin(3.0 * a - 0.4 + s)
      );

      // Separate outer emerald-teal atmospheric halo (does not wash out inner petrol gaps)
      float d = r - R;
      float k = 0.5 + 0.5 * sin(5.0 * a - 0.18 * t + 0.7);

      vec3 halo =
        vec3(0.0, 80.0, 80.0) * g(d, 0.093, 0.093) +
        vec3(55.0, 102.0, 22.0) * g(d, 0.026, 0.026);
      halo *= (1.0 + 0.14 * uBass) * (1.0 - smoothstep(0.125, 0.194, d));

      // Emerald inward silk veil along the outer rim
      c = mix(c, vec3(0.0, 182.0, 135.0), g(d, 0.044, 0.020) * (0.45 + 0.34 * k));

      // Transition smoothly from ring material into exterior atmosphere
      c = mix(c, halo, smoothstep(-0.033, 0.0, d));

      // Broad asymmetric lime-mint outer rim illumination
      c += vec3(66.0, 63.0, 45.0) * g(d, 0.024 + 0.009 * k, 0.010);
      c += vec3(78.0, 35.0, 57.0)
         * g(d, 0.009 + 0.003 * k, 0.006)
         * (1.0 + 0.10 * uHigh + 0.18 * (k - 0.5));

      // Pure black center void applied to final composite
      c *= smoothstep(0.018, 0.075, r);

      gl_FragColor = vec4(tone(c), 1.0);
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

  function resizeFallbackBuffer(w, h) {
    if (glState || !fbCtx) return;
    const targetH = Math.max(120, Math.min(200, Math.round(h * 0.65)));
    const targetW = Math.max(160, Math.round((w / Math.max(1, h)) * targetH));
    if (targetW === fbWidth && targetH === fbHeight && fbImageData) return;

    fbWidth = targetW;
    fbHeight = targetH;
    fbCanvas.width = fbWidth;
    fbCanvas.height = fbHeight;
    fbImageData = fbCtx.createImageData(fbWidth, fbHeight);
    lastFallbackDraw = -Infinity;

    const count = fbWidth * fbHeight;
    fbR = new Float32Array(count);
    fbAngleIdx = new Uint16Array(count);
    fbAngleFrac = new Float32Array(count);

    const aspect = fbWidth / fbHeight;
    let idx = 0;
    for (let y = 0; y < fbHeight; y++) {
      // Match WebGL coordinates: vUv.y = 1 - (y + 0.5) / fbHeight -> py = vUv.y - 0.510
      const py = 0.49 - (y + 0.5) / fbHeight;
      for (let x = 0; x < fbWidth; x++, idx++) {
        const px = ((x + 0.5) / fbWidth - 0.5) * aspect;
        const r = Math.hypot(px, py);
        fbR[idx] = r;

        let a = Math.atan2(py, px);
        if (a < 0) a += TAU;
        const pos = (a / TAU) * ANGLE_STEPS;
        const i0 = Math.floor(pos) % ANGLE_STEPS;
        fbAngleIdx[idx] = i0;
        fbAngleFrac[idx] = pos - Math.floor(pos);
      }
    }
  }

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

    // Render shader at crisp 1.25x CSS pixels (silk glow upscales cleanly while staying fast)
    const glScale = Math.min(dpr, 1.25);
    glCanvas.width = Math.max(1, Math.round(cssWidth * glScale));
    glCanvas.height = Math.max(1, Math.round(cssHeight * glScale));
    if (glState) {
      glState.gl.viewport(0, 0, glCanvas.width, glCanvas.height);
    } else {
      resizeFallbackBuffer(cssWidth, cssHeight);
    }
  }

  window.addEventListener("resize", () => {
    if (animationId) resizeCanvas();
  });

  function updateAudioState(dt) {
    const N = AUDIO_BINS;
    const clampedDt = Math.max(0.001, Math.min(0.1, dt || 1 / 60));
    const ringAlpha = 1 - Math.exp(-clampedDt / 0.061);
    const bandAlpha = 1 - Math.exp(-clampedDt / 0.075);
    const highAlpha = 1 - Math.exp(-clampedDt / 0.067);
    const loudAlpha = 1 - Math.exp(-clampedDt / 0.095);
    const decayFactor = Math.exp(-clampedDt / 0.2);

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

      // Automatic gain control so speech and music drive the aurora consistently
      const peakDecay = Math.exp(-clampedDt / 1.1);
      peakLevel = peak > peakLevel ? peak : peakLevel * peakDecay + peak * (1 - peakDecay);
      const gain = 1 / Math.max(peakLevel, 0.075);
      for (let i = 0; i < N; i++) {
        targetRing[i] = Math.max(-1, Math.min(1, targetRing[i] * gain));
      }
      loudness += (Math.min(1, peak * gain) - loudness) * loudAlpha;

      // Frequency bands: bass (breathing/halo), mids (fold amplitude), highs (outer crest shimmer)
      let bassSum = 0;
      for (let i = 1; i <= 8; i++) bassSum += freqData[i];
      bassLevel += (bassSum / (8 * 255) - bassLevel) * bandAlpha;

      let midSum = 0;
      for (let i = 9; i <= 75; i++) midSum += freqData[i];
      midLevel += (midSum / (67 * 255) - midLevel) * bandAlpha;

      let highSum = 0;
      for (let i = 76; i <= 200; i++) highSum += freqData[i];
      highLevel += (highSum / (125 * 255) - highLevel) * highAlpha;
    } else {
      targetRing.fill(0);
      bassLevel *= decayFactor;
      midLevel *= decayFactor;
      highLevel *= decayFactor;
      loudness *= decayFactor;
    }

    // Separate frame-rate-independent temporal smoothing from spatial smoothing
    for (let i = 0; i < N; i++) {
      temporalRing[i] += (targetRing[i] - temporalRing[i]) * ringAlpha;
    }
    smoothRing.set(temporalRing);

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

  function sampleAudio2D(angle, shift = 0) {
    let u = (angle + shift) / TAU;
    u -= Math.floor(u);
    const pos = u * AUDIO_BINS - 0.5;
    const base = Math.floor(pos);
    const f = pos - base;
    const i0 = ((base % AUDIO_BINS) + AUDIO_BINS) % AUDIO_BINS;
    const i1 = (i0 + 1) % AUDIO_BINS;
    return smoothRing[i0] * (1 - f) + smoothRing[i1] * f;
  }

  function gaussian(d, wi, wo) {
    const q = d / (d < 0 ? wi : wo);
    return Math.exp(-q * q);
  }

  function smoothstep(edge0, edge1, value) {
    const x = Math.max(0, Math.min(1, (value - edge0) / (edge1 - edge0)));
    return x * x * (3 - 2 * x);
  }

  // Fallback CPU distance-field 2D renderer mirroring the WebGL aurora shader
  function drawFallback2D(w, h, t, now) {
    if (!fbCtx || !fbImageData || !fbR) {
      resizeFallbackBuffer(w, h);
    }
    if (!fbCtx || !fbImageData || !fbR) return;

    // Throttle CPU distance-field updates to ~30 FPS while still presenting every frame
    if (now - lastFallbackDraw >= 32) {
      lastFallbackDraw = now;

      const D = 1 + 0.14 * midLevel + 0.08 * loudness;
      const s = 0.3 * t;
      const breathBase = 0.002 * Math.sin(1.05 * t) + 0.01 * bassLevel;

      for (let i = 0; i < ANGLE_STEPS; i++) {
        const a = (i / ANGLE_STEPS) * TAU;
        const z = a + 0.045 * t;
        const b = breathBase + 0.012 * sampleAudio2D(a, 0);

        let R =
          0.421 + b +
          0.011 * Math.cos(2 * a) -
          0.006 * Math.sin(4 * z + 1.1) +
          0.01 * Math.sin(6 * z + 1.93) +
          0.009 * Math.sin(7 * a - 0.19 * t - 2.67);
        const e = Math.max(0, -Math.sin(a) * R - 0.394);
        R -= (e * e) / (e + 0.01);

        const I =
          0.27 + b +
          D *
            (0.01 * Math.sin(2 * z + 0.65) +
              0.016 * Math.sin(3 * z + 0.59) +
              0.015 * Math.sin(4 * a - 0.14 * t + 3.13) +
              0.006 * Math.sin(5 * z + 1.07));

        let C =
          0.355 + b +
          D *
            (0.009 * Math.cos(2 * a) +
              0.015 * Math.sin(3 * z + 1.27) +
              0.015 * Math.sin(5 * a - 0.16 * t + 2.11) +
              0.015 * Math.sin(7 * z) +
              0.009 * Math.sin(8 * a - 0.17 * t - 1.46));
        C = Math.max(I + 0.024, Math.min(R - 0.012, C));

        const B = I + (C - I) * (0.43 + 0.17 * Math.sin(5 * z + 0.6));
        const T = Math.max(
          I + 0.01,
          Math.min(
            R - 0.016,
            C - 0.022 + 0.028 * Math.sin(4 * z - 1.1) + 0.008 * Math.sin(6 * a - 0.24 * t)
          )
        );

        fbRadii.I[i] = I;
        fbRadii.B[i] = B;
        fbRadii.T[i] = T;
        fbRadii.C[i] = C;
        fbRadii.R[i] = R;
        fbRadii.vB[i] = 0.68 + 0.32 * Math.sin(5 * a + 2.1 + s);
        fbRadii.vT[i] = 0.68 + 0.32 * Math.sin(4 * a + 1.3 + s);
        fbRadii.vI[i] = 0.68 + 0.32 * Math.sin(3 * a + 1.1 + s);
        fbRadii.vC[i] = 0.82 + 0.18 * Math.sin(3 * a - 0.4 + s);
        fbRadii.k[i] = 0.5 + 0.5 * Math.sin(5 * a - 0.18 * t + 0.7);
      }

      const pixels = fbImageData.data;
      const count = fbWidth * fbHeight;
      const haloBass = 1 + 0.14 * bassLevel;
      const highBoost = 0.1 * highLevel;
      const { I: arrI, B: arrB, T: arrT, C: arrC, R: arrR, vB: arrVB, vT: arrVT, vI: arrVI, vC: arrVC, k: arrK } = fbRadii;

      for (let idx = 0; idx < count; idx++) {
        const off = idx * 4;
        const r = fbR[idx];
        if (r <= 0.018 || r > 0.68) {
          pixels[off] = 0;
          pixels[off + 1] = 0;
          pixels[off + 2] = 0;
          pixels[off + 3] = 255;
          continue;
        }

        const i0 = fbAngleIdx[idx];
        const i1 = (i0 + 1) % ANGLE_STEPS;
        const f = fbAngleFrac[idx];
        const f1 = 1 - f;

        const I = arrI[i0] * f1 + arrI[i1] * f;
        const B = arrB[i0] * f1 + arrB[i1] * f;
        const T = arrT[i0] * f1 + arrT[i1] * f;
        const C = arrC[i0] * f1 + arrC[i1] * f;
        const R = arrR[i0] * f1 + arrR[i1] * f;
        const vB = arrVB[i0] * f1 + arrVB[i1] * f;
        const vT = arrVT[i0] * f1 + arrVT[i1] * f;
        const vI = arrVI[i0] * f1 + arrVI[i1] * f;
        const vC = arrVC[i0] * f1 + arrVC[i1] * f;
        const k = arrK[i0] * f1 + arrK[i1] * f;

        const x = Math.min(r / 0.27, 1);
        const xx = x * x;
        let cr = 16 * xx;
        let cg = 35 * xx;
        let cb = 78 * x * Math.sqrt(x);

        let m = smoothstep(-0.005, 0.036, r - I);
        cr += (11 - cr) * m;
        cg += (38 - cg) * m;
        cb += (78 - cb) * m;

        m = smoothstep(I + 0.01, Math.max(I + 0.045, C), r);
        cr += (0 - cr) * m;
        cg += (103 - cg) * m;
        cb += (116 - cb) * m;

        // Smoky cobalt fold
        let q = (r - B) / (0.72 + 0.5 * vB);
        let body = vB * gaussian(q, 0.038, 0.019);
        let crest = 0.72 * vB * gaussian(q, 0.008, 0.008);
        cr = cr + (12 - cr) * body + 8 * crest;
        cg = cg + (48 - cg) * body + 43 * crest;
        cb = cb + (97 - cb) * body + 59 * crest;

        // Deep cyan-petrol fold
        q = (r - T) / (0.72 + 0.5 * vT);
        body = vT * gaussian(q, 0.033, 0.023);
        crest = 0.86 * vT * gaussian(q, 0.006, 0.006);
        cr = cr + (0 - cr) * body;
        cg = cg + (122 - cg) * body + 86 * crest;
        cb = cb + (147 - cb) * body + 79 * crest;

        // Inner cobalt-blue reflection
        q = (r - I) / (0.72 + 0.5 * vI);
        body = vI * gaussian(q, 0.023, 0.014);
        crest = vI * gaussian(q, 0.006, 0.006);
        cr = cr + (26 - cr) * body + 42 * crest;
        cg = cg + (39 - cg) * body + 57 * crest;
        cb = cb + (100 - cb) * body + 84 * crest;

        // Main turquoise-aqua fold
        q = (r - C) / (0.72 + 0.5 * vC);
        body = vC * gaussian(q, 0.035, 0.023);
        crest = vC * gaussian(q, 0.006, 0.006);
        cr = cr + (0 - cr) * body;
        cg = cg + (153 - cg) * body + 106 * crest;
        cb = cb + (151 - cb) * body + 96 * crest;

        // Outer emerald atmosphere & rim
        const d = r - R;
        const gWide = gaussian(d, 0.093, 0.093);
        const gNear = gaussian(d, 0.026, 0.026);
        const haloFade = haloBass * (1 - smoothstep(0.125, 0.194, d));
        const hr = 55 * gNear * haloFade;
        const hg = (80 * gWide + 102 * gNear) * haloFade;
        const hb = (80 * gWide + 22 * gNear) * haloFade;

        const veil = gaussian(d, 0.044, 0.02) * (0.45 + 0.34 * k);
        cr += (0 - cr) * veil;
        cg += (182 - cg) * veil;
        cb += (135 - cb) * veil;

        const ext = smoothstep(-0.033, 0, d);
        cr += (hr - cr) * ext;
        cg += (hg - cg) * ext;
        cb += (hb - cb) * ext;

        const rimWide = gaussian(d, 0.024 + 0.009 * k, 0.01);
        const rimHot = gaussian(d, 0.009 + 0.003 * k, 0.006) * (1 + highBoost + 0.18 * (k - 0.5));
        cr += 66 * rimWide + 78 * rimHot;
        cg += 63 * rimWide + 35 * rimHot;
        cb += 45 * rimWide + 57 * rimHot;

        const voidMask = smoothstep(0.018, 0.075, r);
        cr *= voidMask;
        cg *= voidMask;
        cb *= voidMask;

        const maxCh = Math.max(cr, cg, cb) / 255;
        let scale = 1;
        if (maxCh > 0.9) {
          scale = (1 - 0.1 * Math.exp(-(maxCh - 0.9) / 0.1)) / maxCh;
        }

        pixels[off] = Math.min(255, Math.max(0, cr * scale));
        pixels[off + 1] = Math.min(255, Math.max(0, cg * scale));
        pixels[off + 2] = Math.min(255, Math.max(0, cb * scale));
        pixels[off + 3] = 255;
      }

      fbCtx.putImageData(fbImageData, 0, 0);
    }

    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = 1;
    ctx.drawImage(fbCanvas, 0, 0, w, h);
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
    const font = "system-ui, -apple-system, BlinkMacSystemFont, sans-serif";
    const labelSize = Math.max(8, h * 0.033);
    const titleSize = Math.max(11, h * 0.048);

    ctx.textAlign = "center";
    ctx.textBaseline = "alphabetic";
    ctx.shadowColor = "rgba(0, 0, 0, 0.65)";
    ctx.shadowBlur = h * 0.013;

    ctx.font = `500 ${labelSize}px ${font}`;
    ctx.fillStyle = "rgba(143, 196, 187, 0.78)";
    drawTrackedText("AD BREAK", w * 0.5, h * 0.936, h * 0.0048);

    if (adTitle) {
      ctx.font = `400 ${titleSize}px ${font}`;
      ctx.fillStyle = "rgba(193, 214, 211, 0.84)";
      let title = adTitle;
      const maxWidth = w * 0.8;
      if (ctx.measureText(title).width > maxWidth) {
        while (title.length > 1 && ctx.measureText(title + "…").width > maxWidth) {
          title = title.slice(0, -1);
        }
        title += "…";
      }
      const descent = ctx.measureText(title).actualBoundingBoxDescent || titleSize * 0.22;
      const titleY = Math.min(h * 0.988, h - descent - 1);
      ctx.fillText(title, w * 0.5, titleY);
    }
    ctx.restore();
  }

  function drawWaveform() {
    if (animationId) cancelAnimationFrame(animationId);
    startTime = null;
    lastFrameTime = null;
    lastFallbackDraw = -Infinity;
    resizeCanvas();

    function draw(now) {
      const ts = now || 0;
      if (startTime === null) {
        startTime = ts;
        lastFrameTime = ts;
      }
      const dt = (ts - lastFrameTime) * 0.001;
      lastFrameTime = ts;
      const t = (ts - startTime) * 0.001;
      const w = cssWidth;
      const h = cssHeight;

      updateAudioState(dt);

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
        drawFallback2D(w, h, t, ts);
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
    temporalRing.fill(0);
    smoothRing.fill(0);
    targetRing.fill(0);
    bassLevel = 0;
    midLevel = 0;
    highLevel = 0;
    peakLevel = 0.1;
    loudness = 0;
    adTitle = "";
    startTime = null;
    lastFrameTime = null;
    lastFallbackDraw = -Infinity;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    // AI-GENERATED END
  }

  window.visualizer = { show, hide };
});