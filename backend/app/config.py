"""
Configuration settings for the Multimodal Plastic Pollution Detection System.
"""
import os
from pathlib import Path

# Base paths
BASE_DIR = Path(__file__).resolve().parent.parent.parent
BACKEND_DIR = Path(__file__).resolve().parent.parent
STORAGE_DIR = BACKEND_DIR / "storage"

UPLOAD_IMAGES_DIR = STORAGE_DIR / "uploads" / "images"
ANNOTATED_IMAGES_DIR = STORAGE_DIR / "annotated" / "images"
HEATMAP_IMAGES_DIR = STORAGE_DIR / "heatmaps" / "images"
UPLOAD_VIDEOS_DIR = STORAGE_DIR / "uploads" / "videos"
EXTRACTED_FRAMES_DIR = STORAGE_DIR / "frames"
ANNOTATED_VIDEOS_DIR = STORAGE_DIR / "annotated" / "videos"
REPORTS_DIR = STORAGE_DIR / "reports"

for directory in [
    STORAGE_DIR,
    UPLOAD_IMAGES_DIR,
    ANNOTATED_IMAGES_DIR,
    HEATMAP_IMAGES_DIR,
    UPLOAD_VIDEOS_DIR,
    EXTRACTED_FRAMES_DIR,
    ANNOTATED_VIDEOS_DIR,
    REPORTS_DIR,
]:
    directory.mkdir(parents=True, exist_ok=True)

# Model weights path (reuses existing best.pt in workspace root)
DEFAULT_WEIGHTS_PATH = BASE_DIR / "best.pt"
YOLO_WEIGHTS_PATH = Path(os.getenv("YOLO_WEIGHTS_PATH", str(DEFAULT_WEIGHTS_PATH)))

# Database URL (SQLite by default for zero-config local execution, supports PostgreSQL via DATABASE_URL)
DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite:///{STORAGE_DIR / 'plastic_monitoring.db'}")

# Verified Dataset & Model Evaluation Metadata (from plastic-waste-detection-practice & notebook)
DATASET_INFO = {
    "name": "plastic-waste-detection-practice",
    "source": "Roboflow Universe (aditi-chauhan/plastic-waste-detection-practice, v1)",
    "license": "CC BY 4.0",
    "total_images": 2769,
    "splits": {
        "train": 1938,
        "valid": 554,
        "test": 277,
    },
    "num_classes": 10,
}

MODEL_EVALUATION_METRICS = {
    "architecture": "YOLOv8s (Small)",
    "parameters": 11129454,
    "gflops": 28.5,
    "epochs_trained": 40,
    "test_images_evaluated": 276,
    "test_instances_evaluated": 525,
    "precision": 0.916,
    "recall": 0.857,
    "f1_score": 0.885,
    "map50": 0.919,
    "map50_95": 0.786,
    "avg_latency_ms": 18.36,
    "throughput_fps": 54.5,
    "hardware_tested": "NVIDIA Tesla T4 (15GB VRAM)",
}

# Category descriptions grounded in the 10 dataset classes
CATEGORY_DESCRIPTIONS = {
    "Plastic-Wrapper": "Flexible plastic films, snack wrappers, and multi-layer packaging that commonly litter land and waterways.",
    "PlasticStraw": "Slender single-use polypropylene/polystyrene drinking straws, often missed by mechanical recycling screens.",
    "Styrofoam": "Expanded polystyrene (EPS) foam fragments and food containers that easily break into persistent micro-pieces.",
    "large": "Large plastic debris items and bulky polymer waste fragments visible in field surveys.",
    "plastic-bottles": "Rigid PET/HDPE beverage and water bottles; among the most recoverable and recyclable plastic streams.",
    "plastic-cup": "Single-use disposable plastic beverage cups (PET/PP/PS).",
    "plastic-cups": "Disposable plastic cups (dataset variant label alongside plastic-cup).",
    "plastic-spoon": "Single-use plastic cutlery and utensils.",
    "plastic_box": "Rigid plastic food containers, clamshells, and storage boxes.",
    "small": "Small fragmented plastic debris and micro-litter pieces.",
}
