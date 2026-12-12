const path = require("path");
const fs = require("fs");

const MODEL_ID = "onnx-community/Kokoro-82M-v1.0-ONNX";
const MAX_CHUNK_CHARS = 75;
const SENTENCE_PAUSE_SECONDS = 0.12;
const DEFAULT_SAMPLE_RATE = 24000;

let tts = null;
let RawAudioCtor = null;
let initPromise = null;
let selectedVoice = null;
// Serialize TTS jobs so two concurrent ONNX runs never double peak memory
let generationQueue = Promise.resolve();

const voiceList = [
  "af_heart",
  "af_alloy",
  "af_aoede",
  "af_bella",
  "af_jessica",
  "af_kore",
  "af_nicole",
  "af_nova",
  "af_river",
  "af_sarah",
  "af_sky",
  "am_adam",
  "am_echo",
  "am_eric",
  "am_fenrir",
  "am_liam",
  "am_michael",
  "am_onyx",
  "am_puck",
  "am_santa",
  "bf_emma",
  "bf_isabella",
  "bm_george",
  "bm_lewis",
  "bf_alice",
  "bf_lily",
  "bm_daniel",
  "bm_fable",
];

function getRandomVoice() {
  return voiceList[Math.floor(Math.random() * voiceList.length)];
}

// AI-GENERATED WITH Antigravity / Gemini (December 2026)
// Prompt: Optimize Kokoro-82M TTS memory usage to stay under Render Free Tier's 512MB RAM limit
// by splitting long ad break texts into short chunks, using single-threaded ONNX session options,
// and serializing audio generation jobs.
function splitTextIntoChunks(text, maxChars = MAX_CHUNK_CHARS) {
  const normalized = String(text || "").replace(/\s+/g, " ").trim();
  if (!normalized) return [];

  const sentences = normalized.split(/(?<=[.!?])\s+/).filter(Boolean);
  const chunks = [];

  for (const sentence of sentences) {
    if (sentence.length <= maxChars) {
      chunks.push({ text: sentence, endOfSentence: true });
      continue;
    }

    // Split long sentences on clause punctuation first
    const clauses = sentence.split(/(?<=[,;:\-–—])\s+/).filter(Boolean);
    for (let ci = 0; ci < clauses.length; ci++) {
      const clause = clauses[ci];
      const isLastClause = ci === clauses.length - 1;

      if (clause.length <= maxChars) {
        chunks.push({ text: clause, endOfSentence: isLastClause });
        continue;
      }

      // Hard-wrap very long clauses on word boundaries so ONNX tensors stay small
      const words = clause.split(/\s+/);
      let current = "";
      for (const word of words) {
        if (current && current.length + 1 + word.length > maxChars) {
          chunks.push({ text: current, endOfSentence: false });
          current = word;
        } else {
          current = current ? `${current} ${word}` : word;
        }
      }
      if (current) {
        chunks.push({ text: current, endOfSentence: isLastClause });
      }
    }
  }

  return chunks;
}

async function initializeTTS() {
  if (tts) return tts;
  if (initPromise) return initPromise;

  initPromise = (async () => {
    try {
      // 1. import the AI model dynamically because node.js uses require statements
      const kokoroModule = await import("kokoro-js");
      const KokoroTTS = kokoroModule.KokoroTTS;

      // 2. Load the q8 model with single-threaded ONNX session options to keep peak RAM low
      try {
        const transformers = await import("@huggingface/transformers");
        RawAudioCtor = transformers.RawAudio;
        const [model, tokenizer] = await Promise.all([
          transformers.StyleTextToSpeech2Model.from_pretrained(MODEL_ID, {
            dtype: "q8",
            session_options: {
              intraOpNumThreads: 1,
              interOpNumThreads: 1,
              enableCpuMemArena: true,
              enableMemPattern: true,
              executionMode: "sequential",
            },
          }),
          transformers.AutoTokenizer.from_pretrained(MODEL_ID),
        ]);
        tts = new KokoroTTS(model, tokenizer);
      } catch (sessionErr) {
        console.warn(
          "Falling back to KokoroTTS.from_pretrained default loader:",
          sessionErr.message,
        );
        tts = await KokoroTTS.from_pretrained(MODEL_ID, { dtype: "q8" });
      }

      // 3. select a random voice from the available voices
      selectedVoice = getRandomVoice();
      console.log("Selected voice:", selectedVoice);
      return tts;
    } catch (error) {
      initPromise = null;
      console.error("Failed to initialize TTS:", error);
      throw error;
    }
  })();

  return initPromise;
}

function concatAudioChunks(audioParts, sampleRate) {
  let totalLength = 0;
  for (const part of audioParts) {
    totalLength += part.samples.length + part.pauseSamples;
  }

  const merged = new Float32Array(totalLength);
  let offset = 0;
  for (const part of audioParts) {
    merged.set(part.samples, offset);
    offset += part.samples.length + part.pauseSamples;
  }

  return merged;
}

async function runGenerateSpeech(adBreakText, audioFile) {
  try {
    // 1. Initialize TTS if not already done
    if (!tts) {
      await initializeTTS();
    }

    // 2. Check if the selected voice is valid
    if (!selectedVoice) {
      throw new Error("No valid voice selected for TTS.");
    }

    // 3. Generate audio in short chunks so intermediate ONNX tensors stay small
    const chunks = splitTextIntoChunks(adBreakText, MAX_CHUNK_CHARS);
    if (chunks.length === 0) {
      throw new Error("Cannot generate TTS audio for empty text.");
    }

    const audioParts = [];
    let sampleRate = DEFAULT_SAMPLE_RATE;
    let firstAudioInstance = null;

    for (let i = 0; i < chunks.length; i++) {
      const chunk = chunks[i];
      const audio = await tts.generate(chunk.text, { voice: selectedVoice });
      if (!firstAudioInstance) firstAudioInstance = audio;
      sampleRate = audio.sampling_rate || DEFAULT_SAMPLE_RATE;

      const isLast = i === chunks.length - 1;
      const pauseSamples =
        !isLast && chunk.endOfSentence
          ? Math.round(sampleRate * SENTENCE_PAUSE_SECONDS)
          : 0;

      audioParts.push({
        samples: audio.audio,
        pauseSamples,
      });
    }

    // 4. build file path
    const audioDir = path.join(__dirname, "../../../frontend/assets/audio");
    const adBreakAudio = path.join(audioDir, audioFile);

    if (!fs.existsSync(audioDir)) {
      fs.mkdirSync(audioDir, { recursive: true });
    }

    if (audioParts.length === 1 && firstAudioInstance) {
      await firstAudioInstance.save(adBreakAudio);
    } else {
      const mergedSamples = concatAudioChunks(audioParts, sampleRate);
      const AudioClass = RawAudioCtor || firstAudioInstance.constructor;
      const combinedAudio = new AudioClass(mergedSamples, sampleRate);
      await combinedAudio.save(adBreakAudio);
    }

    return adBreakAudio;
  } catch (error) {
    console.error("Audio generation has failed:", error);
    throw error;
  }
}

function generateSpeech(adBreakText, audioFile) {
  const job = generationQueue.then(() =>
    runGenerateSpeech(adBreakText, audioFile),
  );
  // Keep the queue alive even if one job fails
  generationQueue = job.catch(() => {});
  return job;
}
// AI-GENERATED END

async function generateAdBreakNotification() {
  const notificationText =
    "Attention! An ad break is coming up. Please stay tuned for the upcoming advertisements.";
  const audioFileName = "adBreakNotification.wav";
  await generateSpeech(notificationText, audioFileName);
  return `/assets/audio/${audioFileName}`;
}

module.exports = {
  generateSpeech,
  generateAdBreakNotification,
  initializeTTS,
  splitTextIntoChunks,
};
