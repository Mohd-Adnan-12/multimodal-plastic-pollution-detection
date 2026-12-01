# 🚀 Deployment Guide: Docker & Render

This project supports two production-ready deployment workflows:
1. **Render (Single Unified Docker Web Service)** — serves both the React frontend and FastAPI AI backend from one URL.
2. **Docker Compose (Two-Container Stack)** — runs `frontend` (Nginx) and `backend` (FastAPI) separately.

---

## ☁️ Option 1: Deploy on Render

### Step 1: Push Your Code to GitHub
Make sure `best.pt`, `Dockerfile`, `render.yaml`, `backend/`, and `frontend/` are committed and pushed to your GitHub repository.

### Step 2: Deploy via Render Blueprint (`render.yaml`)
1. Go to [https://dashboard.render.com](https://dashboard.render.com).
2. Click **New +** → **Blueprint**.
3. Connect your GitHub repository.
4. Render automatically detects `render.yaml` and builds `./Dockerfile`:
   - Stage 1 (`node:22-alpine`) builds `frontend/dist`.
   - Stage 2 (`python:3.11-slim`) installs `backend/requirements.txt`, loads `best.pt`, and serves both the React UI and `/api/v1/*` endpoints on `$PORT`.
5. Wait for the health check (`/health`) to pass, then open your live `.onrender.com` URL!

> **Memory Note**: PyTorch + YOLOv8s + OpenAI CLIP require ~1.5–2.0 GB RAM. Use Render's **Standard** plan (`2 GB RAM` in `render.yaml`) for reliable image, video, and CLIP inference without out-of-memory restarts.

---

## 🐳 Option 2: Run with Docker Compose

From the project root:
```bash
docker compose up --build
```
- **Frontend UI**: [http://localhost:3000](http://localhost:3000)
- **Backend API & Swagger Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

To run in detached mode:
```bash
docker compose up -d --build
```
To stop:
```bash
docker compose down
```

---

## 🐳 Option 3: Test the Unified Render Dockerfile Locally
```bash
docker build -t multimodal-plastic-app .
docker run -p 8000:8000 multimodal-plastic-app
```
Then open **[http://localhost:8000](http://localhost:8000)** in your browser.
