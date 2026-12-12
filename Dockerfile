FROM node:20-slim

WORKDIR /app

RUN apt-get update && apt-get install -y python3 make g++ && rm -rf /var/lib/apt/lists/*

COPY backend/package*.json ./backend/
RUN cd backend && npm install --omit=dev

# Pre-cache Kokoro-82M q8 model files during build to avoid a cold-start download RAM spike at runtime
RUN cd backend && node -e "import('@huggingface/transformers').then(async ({ StyleTextToSpeech2Model, AutoTokenizer }) => { const id = 'onnx-community/Kokoro-82M-v1.0-ONNX'; await Promise.all([AutoTokenizer.from_pretrained(id), StyleTextToSpeech2Model.from_pretrained(id, { dtype: 'q8', session_options: { intraOpNumThreads: 1, interOpNumThreads: 1 } })]); console.log('Kokoro q8 model pre-cached.'); }).catch((e) => console.warn('Kokoro pre-cache skipped:', e.message))"

COPY backend ./backend
COPY frontend ./frontend

# Keep glibc malloc arenas, OpenMP threads, and V8 heap bounded at runtime so Kokoro q8 fits in 512MB RAM
ENV MALLOC_ARENA_MAX=2 \
    OMP_NUM_THREADS=1 \
    NODE_OPTIONS="--max-old-space-size=128"

WORKDIR /app/backend
EXPOSE 3000
CMD ["node", "server.js"]
