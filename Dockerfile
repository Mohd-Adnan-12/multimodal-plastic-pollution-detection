# ==============================================================================
# Unified Production Dockerfile (Frontend + Backend)
# Optimized for Hugging Face Spaces (Port 7860, Free 16GB RAM) & Docker
# ==============================================================================
# Stage 1: Build React Frontend
FROM node:22-alpine AS frontend-builder
WORKDIR /frontend
COPY frontend/package.json frontend/package-lock.json* ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

# Stage 2: Build Python FastAPI + AI Backend
FROM python:3.11-slim

ENV PYTHONDONTWRITEBYTECODE=1
ENV PYTHONUNBUFFERED=1
ENV PORT=8000
ENV MALLOC_ARENA_MAX=2
ENV OMP_NUM_THREADS=1
ENV YOLO_WEIGHTS_PATH=/app/best.pt
ENV FRONTEND_DIST_DIR=/app/frontend/dist
ENV YOLO_CONFIG_DIR=/tmp/Ultralytics
ENV HF_HOME=/tmp/huggingface
ENV MPLCONFIGDIR=/tmp/matplotlib

WORKDIR /app

# System dependencies for OpenCV & healthchecks
RUN apt-get update && apt-get install -y --no-install-recommends \
    curl \
    libglib2.0-0 \
    libgl1 \
    && rm -rf /var/lib/apt/lists/*

# Install CPU-only PyTorch first (avoids ~2.5GB of unused CUDA packages)
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir torch torchvision --index-url https://download.pytorch.org/whl/cpu

# Install remaining backend dependencies
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

# Download trained weights from GitHub release/main, copy backend code, and built frontend
RUN curl -fsSL https://github.com/Mohd-Adnan-12/multimodal-plastic-pollution-detection/raw/main/best.pt -o /app/best.pt
COPY backend/app /app/backend/app
COPY --from=frontend-builder /frontend/dist /app/frontend/dist

# Ensure storage directory exists and is writable by non-root UID 1000 (HF Spaces)
RUN mkdir -p /app/backend/storage && chmod -R 777 /app/backend/storage /tmp

WORKDIR /app/backend

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=10s --start-period=45s --retries=3 \
    CMD curl -f http://localhost:${PORT}/health || exit 1

CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
