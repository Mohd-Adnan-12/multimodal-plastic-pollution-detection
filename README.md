---
title: Multimodal Plastic Pollution Detection
emoji: 🌊
colorFrom: green
colorTo: emerald
sdk: docker
app_port: 7860
pinned: false
---

# 🌊 Multimodal Plastic Pollution Detection System

An AI-powered environmental monitoring platform combining **YOLOv8s** object detection, **ByteTrack** multi-object video tracking, **Detection-Confidence Heatmaps (XAI)**, and **OpenAI CLIP (ViT-B/32)** vision-language search to detect, classify, and analyze plastic pollution across images and videos.

---

## ✨ Key Features

- **📸 Image-Based Plastic Detection**:
  - Automatic YOLOv8s detection upon image upload across 10 trained plastic categories.
  - Side-by-side **3-panel comparison**: Original Image, Annotated Detection Output, and **Detection-Confidence Heatmap (XAI)**.
  - Waste-stream categorization (`Recyclable (PET/PP)`, `Single-Use / Landfill`, `Hazardous (Styrofoam)`).
  - **OpenAI CLIP Vision-Language Search**: Query detected plastic crops using natural language (e.g., *"find transparent plastic drink bottles"*).
- **🎥 Video-Based Plastic Detection & Tracking**:
  - Automatic frame extraction via OpenCV (`Every 5 frames`).
  - **ByteTrack** multi-object tracking to assign persistent Track IDs and prevent duplicate counting.
  - Per-frame heatmaps, interactive **Frame-by-Frame Analysis Gallery**, and browser-playable **H.264 MP4** video rendering via FFmpeg.
- **📊 Dashboard, Analytics & Exportable Reports**:
  - Real-time Recharts visualizations backed by SQLAlchemy/SQLite.
  - Unified searchable & filterable Analysis History.
  - Downloadable **CSV**, **JSON**, and **PDF** environmental audit reports.

---

## 📦 Dataset & Model Benchmarks

- **Dataset**: `plastic-waste-detection-practice` (Version 1, Roboflow Universe, CC BY 4.0)
- **Total Verified Images**: **2,769** (`70%` Train: 1,938 | `20%` Validation: 554 | `10%` Test: 277)
- **Supported Classes (10)**: `Plastic-Wrapper`, `PlasticStraw`, `Styrofoam`, `large`, `plastic-bottles`, `plastic-cup`, `plastic-cups`, `plastic-spoon`, `plastic_box`, `small`
- **Model Architecture**: YOLOv8s (`best.pt` — 11.13M parameters, 28.5 GFLOPs, trained for 40 epochs)

| Metric (Independent Test Set: 276 Evaluated Images, 525 Instances) | Score |
| :--- | :---: |
| **mAP@50** | **91.9%** |
| **mAP@50-95** | **78.6%** |
| **Precision** | **91.6%** |
| **Recall** | **85.7%** |
| **F1-Score** | **88.5%** |

---

## 📁 Project Structure

```text
├── backend/
│   ├── app/
│   │   ├── main.py                 # FastAPI endpoints & static SPA serving
│   │   ├── config.py               # Storage paths, dataset & benchmark metadata
│   │   ├── database.py             # SQLAlchemy models & SQLite setup
│   │   ├── schemas.py              # Pydantic request/response schemas
│   │   ├── bytetrack_plastic.yaml  # Tuned ByteTrack configuration
│   │   └── services/
│   │       ├── yolo_service.py     # YOLOv8s inference, waste streams & heatmaps
│   │       ├── video_service.py    # OpenCV extraction, ByteTrack & H.264 render
│   │       ├── clip_service.py     # OpenAI CLIP natural language crop search
│   │       └── report_service.py   # CSV, JSON & PDF report generation
│   ├── requirements.txt
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── components/             # Dashboard, Image, Video, Categories, Analytics, History, About
│   │   └── services/api.js         # Axios API client
│   ├── Dockerfile
│   └── nginx.conf
├── best.pt                         # Trained YOLOv8s model weights
├── Dockerfile                      # Unified multi-stage Dockerfile (Render)
├── docker-compose.yml              # 2-container Docker Compose orchestration
├── render.yaml                     # Render Blueprint configuration
├── DEPLOYMENT.md                   # Docker & Render deployment guide
└── Multimodal_Plastic_Pollution_Detection.ipynb
```

---

## 🚀 Quick Start

### Option 1: Run Locally

**Terminal 1 — Backend (FastAPI):**
```bash
cd backend
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt
PYTHONPATH=. uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

**Terminal 2 — Frontend (React + Vite):**
```bash
cd frontend
npm install
npm run dev
```
Open **[http://localhost:5173](http://localhost:5173)** in your browser.

---

### Option 2: Run with Docker Compose
```bash
docker compose up --build
```
- **Frontend UI**: [http://localhost:3000](http://localhost:3000)
- **Backend API Docs**: [http://localhost:8000/docs](http://localhost:8000/docs)

---

### Option 3: Deploy on Render
1. Go to [Render Dashboard](https://dashboard.render.com) → **New +** → **Blueprint**.
2. Connect this GitHub repository (`render.yaml` + `Dockerfile` are pre-configured).
3. See [DEPLOYMENT.md](DEPLOYMENT.md) for full details.
