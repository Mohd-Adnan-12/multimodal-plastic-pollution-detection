"""
YOLOv8 Object Detection & Annotation Service.
Reuses the existing trained best.pt weights without modification.
"""
import time
from pathlib import Path
from typing import Dict, List, Tuple, Optional, Any

import cv2
import numpy as np
import torch
from PIL import Image
from ultralytics import YOLO

from app.config import YOLO_WEIGHTS_PATH
from app.schemas import BoundingBox, ImageDetectionItem


# Distinct, high-contrast BGR colors for the 10 classes
CLASS_COLORS_BGR = [
    (34, 139, 34),    # Forest Green
    (16, 185, 129),   # Emerald
    (245, 158, 11),   # Amber
    (59, 130, 246),   # Blue
    (239, 68, 68),    # Red
    (168, 85, 247),   # Purple
    (236, 72, 153),   # Pink
    (20, 184, 166),   # Teal
    (234, 88, 12),    # Orange
    (99, 102, 241),   # Indigo
]


# Mapping from the 10 YOLO plastic classes to waste recyclability streams
CLASS_RECYCLABILITY_MAP = {
    "plastic-bottles": "Recyclable (PET/PP)",
    "plastic_box": "Recyclable (PET/PP)",
    "large": "Recyclable (PET/PP)",
    "Plastic-Wrapper": "Single-Use / Landfill",
    "PlasticStraw": "Single-Use / Landfill",
    "plastic-cup": "Single-Use / Landfill",
    "plastic-cups": "Single-Use / Landfill",
    "plastic-spoon": "Single-Use / Landfill",
    "small": "Single-Use / Landfill",
    "Styrofoam": "Hazardous (Styrofoam)",
}


def get_recyclability_status(class_name: str) -> str:
    return CLASS_RECYCLABILITY_MAP.get(class_name, "Single-Use / Landfill")


class YoloDetectionService:
    def __init__(self, weights_path: Path = YOLO_WEIGHTS_PATH):
        self.weights_path = Path(weights_path)
        self.device = self._detect_device()
        self.model: Optional[YOLO] = None
        self.class_names: List[str] = []

    @staticmethod
    def _detect_device() -> str:
        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
        return "cpu"

    def load_model(self):
        if not self.weights_path.exists():
            raise FileNotFoundError(
                f"Trained YOLO weights not found at: {self.weights_path}"
            )
        self.model = YOLO(str(self.weights_path))
        self.class_names = [
            self.model.names[i] for i in range(len(self.model.names))
        ]
        print(
            f"[YOLOService] Loaded {self.weights_path.name} on '{self.device}' "
            f"with {len(self.class_names)} classes: {self.class_names}"
        )

    def get_class_names(self) -> List[str]:
        return self.class_names

    def detect_image_file(
        self,
        image_path: Path,
        annotated_output_path: Path,
        heatmap_output_path: Optional[Path] = None,
        confidence_threshold: float = 0.25,
        iou_threshold: float = 0.45,
    ) -> Dict[str, Any]:
        """Runs YOLOv8 inference on an image file and writes an annotated copy."""
        if self.model is None:
            raise RuntimeError("YOLO model is not loaded.")

        start_t = time.perf_counter()
        raw_bgr = cv2.imread(str(image_path))
        if raw_bgr is None:
            raise ValueError(f"Could not read image file: {image_path}")

        img_h, img_w = raw_bgr.shape[:2]

        results = self.model.predict(
            source=raw_bgr,
            conf=confidence_threshold,
            iou=iou_threshold,
            verbose=False,
            device=self.device,
        )[0]

        detections: List[ImageDetectionItem] = []
        category_counts: Dict[str, int] = {}
        recyclability_summary: Dict[str, int] = {}
        confidences: List[float] = []

        annotated_bgr = raw_bgr.copy()

        for idx, box in enumerate(results.boxes):
            x1, y1, x2, y2 = map(float, box.xyxy[0].tolist())
            x1 = max(0.0, min(float(img_w), x1))
            y1 = max(0.0, min(float(img_h), y1))
            x2 = max(0.0, min(float(img_w), x2))
            y2 = max(0.0, min(float(img_h), y2))

            cls_id = int(box.cls[0].item())
            cls_name = self.model.names.get(cls_id, f"class_{cls_id}")
            conf = float(box.conf[0].item())
            rec_status = get_recyclability_status(cls_name)
            confidences.append(conf)
            category_counts[cls_name] = category_counts.get(cls_name, 0) + 1
            recyclability_summary[rec_status] = recyclability_summary.get(rec_status, 0) + 1

            detections.append(
                ImageDetectionItem(
                    detection_id=idx + 1,
                    class_id=cls_id,
                    class_name=cls_name,
                    confidence=round(conf, 4),
                    recyclability_status=rec_status,
                    box=BoundingBox(
                        x1=round(x1, 2),
                        y1=round(y1, 2),
                        x2=round(x2, 2),
                        y2=round(y2, 2),
                        width=round(x2 - x1, 2),
                        height=round(y2 - y1, 2),
                    ),
                )
            )

            self._draw_box(
                annotated_bgr,
                int(x1),
                int(y1),
                int(x2),
                int(y2),
                f"{cls_name} {conf * 100:.1f}%",
                cls_id,
            )

        cv2.imwrite(str(annotated_output_path), annotated_bgr)
        if heatmap_output_path is not None:
            heatmap_bgr = self.generate_confidence_heatmap(raw_bgr, results.boxes)
            cv2.imwrite(str(heatmap_output_path), heatmap_bgr)
        elapsed_ms = (time.perf_counter() - start_t) * 1000.0
        avg_conf = round(sum(confidences) / len(confidences), 4) if confidences else None

        return {
            "image_width": img_w,
            "image_height": img_h,
            "total_objects": len(detections),
            "avg_confidence": avg_conf,
            "processing_time_ms": round(elapsed_ms, 2),
            "category_counts": category_counts,
            "recyclability_summary": recyclability_summary,
            "detections": detections,
        }

    @staticmethod
    def generate_confidence_heatmap(raw_bgr: np.ndarray, boxes: Any) -> np.ndarray:
        """Generates a detection-confidence Gaussian heatmap overlay (Module 8 of notebook)."""
        h, w = raw_bgr.shape[:2]
        cam_map = np.zeros((h, w), dtype=np.float32)

        for b in boxes:
            x1, y1, x2, y2 = map(int, b.xyxy[0].tolist())
            x1, x2 = max(0, x1), min(w, x2)
            y1, y2 = max(0, y1), min(h, y2)
            if x2 > x1 and y2 > y1:
                conf = float(b.conf[0].item())
                cam_map[y1:y2, x1:x2] = np.maximum(cam_map[y1:y2, x1:x2], conf)

        if np.max(cam_map) > 0:
            cam_map = cv2.GaussianBlur(cam_map, (101, 101), 0)
            cam_map = np.uint8(255 * (cam_map / (np.max(cam_map) + 1e-6)))
            cam_colored = cv2.applyColorMap(cam_map, cv2.COLORMAP_JET)
            return cv2.addWeighted(raw_bgr, 0.6, cam_colored, 0.4, 0)
        return raw_bgr.copy()

    @staticmethod
    def _draw_box(
        img: np.ndarray,
        x1: int,
        y1: int,
        x2: int,
        y2: int,
        label: str,
        cls_id: int,
    ):
        color = CLASS_COLORS_BGR[cls_id % len(CLASS_COLORS_BGR)]
        h, w = img.shape[:2]
        thickness = max(2, int(round(min(h, w) / 300)))
        font_scale = max(0.45, min(0.85, min(h, w) / 900))

        cv2.rectangle(img, (x1, y1), (x2, y2), color, thickness)

        (tw, th), baseline = cv2.getTextSize(
            label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, max(1, thickness - 1)
        )
        label_y1 = max(0, y1 - th - baseline - 6)
        label_y2 = max(th + baseline + 6, y1)
        cv2.rectangle(img, (x1, label_y1), (min(w, x1 + tw + 8), label_y2), color, -1)
        cv2.putText(
            img,
            label,
            (x1 + 4, label_y2 - baseline - 2),
            cv2.FONT_HERSHEY_SIMPLEX,
            font_scale,
            (255, 255, 255),
            max(1, thickness - 1),
            cv2.LINE_AA,
        )


yolo_service = YoloDetectionService()
