"""
OpenAI CLIP Vision-Language Service (openai/clip-vit-base-patch32).
Implements the exact Multimodal Zero-Shot Recyclability Reasoning and
Natural Language Query Search from Module 7 of the project notebook.
"""
from pathlib import Path
from typing import List, Dict, Any, Optional

import numpy as np
import torch
from PIL import Image
from transformers import CLIPProcessor, CLIPModel


EXPERT_PROMPTS = [
    "recyclable transparent plastic water bottle",
    "single-use non-recyclable plastic packaging wrapper",
    "disposable plastic cup or drink container",
    "hazardous non-biodegradable styrofoam piece",
    "rigid reusable polypropylene container or box",
    "thin single-use plastic straw or utensil",
]


class ClipMultimodalService:
    def __init__(self, model_id: str = "openai/clip-vit-base-patch32"):
        self.model_id = model_id
        self.device = self._detect_device()
        self.model: Optional[CLIPModel] = None
        self.processor: Optional[CLIPProcessor] = None
        self._load_error: Optional[str] = None

    @staticmethod
    def _detect_device() -> str:
        if torch.cuda.is_available():
            return "cuda"
        if hasattr(torch.backends, "mps") and torch.backends.mps.is_available():
            return "mps"
        return "cpu"

    def ensure_loaded(self) -> bool:
        """Lazily loads CLIP on first use so server startup remains fast."""
        if self.model is not None and self.processor is not None:
            return True
        try:
            print(f"[CLIPService] Loading {self.model_id} on '{self.device}'...")
            self.model = CLIPModel.from_pretrained(self.model_id).to(self.device)
            self.model.eval()
            self.processor = CLIPProcessor.from_pretrained(self.model_id)
            self._load_error = None
            print("[CLIPService] OpenAI CLIP loaded successfully.")
            return True
        except Exception as e:
            self._load_error = str(e)
            print(f"[CLIPService] Warning: Could not load CLIP model: {e}")
            return False

    @staticmethod
    def _extract_tensor(out: Any, attr_name: str, proj_layer: Any = None) -> torch.Tensor:
        if isinstance(out, torch.Tensor):
            return out
        if hasattr(out, attr_name) and getattr(out, attr_name) is not None:
            return getattr(out, attr_name)
        if hasattr(out, "pooler_output") and out.pooler_output is not None:
            return proj_layer(out.pooler_output) if proj_layer is not None else out.pooler_output
        return out[0]

    @staticmethod
    def _map_prompt_to_recyclability(prompt: str) -> str:
        low = prompt.lower()
        if "styrofoam" in low:
            return "Hazardous (Styrofoam)"
        if "recyclable" in low or "reusable" in low:
            return "Recyclable (PET/PP)"
        return "Single-Use / Landfill"

    def classify_crops(
        self,
        image_path: Path,
        detections: List[Any],
    ) -> Dict[str, int]:
        """
        Crops each YOLO detection from the image, runs CLIP zero-shot classification
        against EXPERT_PROMPTS, and populates recyclability fields in-place.
        Returns summary counts per recyclability stream.
        """
        summary: Dict[str, int] = {}
        if not detections or not self.ensure_loaded():
            return summary

        pil_img = Image.open(image_path).convert("RGB")
        crops: List[Image.Image] = []
        valid_indices: List[int] = []

        for idx, det in enumerate(detections):
            x1 = max(0, int(det.box.x1))
            y1 = max(0, int(det.box.y1))
            x2 = min(pil_img.width, int(det.box.x2))
            y2 = min(pil_img.height, int(det.box.y2))
            if x2 > x1 and y2 > y1:
                crops.append(pil_img.crop((x1, y1, x2, y2)))
                valid_indices.append(idx)

        if not crops:
            return summary

        inputs = self.processor(
            text=EXPERT_PROMPTS,
            images=crops,
            return_tensors="pt",
            padding=True,
        ).to(self.device)

        with torch.no_grad():
            out = self.model(**inputs)
            probs = out.logits_per_image.softmax(dim=1).cpu().numpy()

        for crop_i, det_i in enumerate(valid_indices):
            prob_vec = probs[crop_i]
            top_idx = int(np.argmax(prob_vec))
            top_prompt = EXPERT_PROMPTS[top_idx]
            clip_conf = round(float(prob_vec[top_idx]), 4)
            rec_status = self._map_prompt_to_recyclability(top_prompt)

            detections[det_i].clip_alignment = top_prompt
            detections[det_i].clip_confidence = clip_conf
            detections[det_i].recyclability_status = rec_status
            summary[rec_status] = summary.get(rec_status, 0) + 1

        return summary

    def search_crops_by_text(
        self,
        image_path: Path,
        detections: List[Dict[str, Any]],
        query: str,
        top_k: int = 5,
    ) -> List[Dict[str, Any]]:
        """
        Computes cosine similarity between a natural language query and
        all YOLO-detected object crops in the image (Cell 30 logic).
        """
        if not detections or not self.ensure_loaded():
            return []

        pil_img = Image.open(image_path).convert("RGB")
        crops: List[Image.Image] = []
        valid_dets: List[Dict[str, Any]] = []

        for det in detections:
            box = det["box"]
            x1 = max(0, int(box["x1"]))
            y1 = max(0, int(box["y1"]))
            x2 = min(pil_img.width, int(box["x2"]))
            y2 = min(pil_img.height, int(box["y2"]))
            if x2 > x1 and y2 > y1:
                crops.append(pil_img.crop((x1, y1, x2, y2)))
                valid_dets.append(det)

        if not crops:
            return []

        inputs = self.processor(
            text=[query],
            images=crops,
            return_tensors="pt",
            padding=True,
        ).to(self.device)

        with torch.no_grad():
            out = self.model(**inputs)
            text_feat = out.text_embeds
            img_feat = out.image_embeds

            text_feat = text_feat / text_feat.norm(dim=-1, keepdim=True)
            img_feat = img_feat / img_feat.norm(dim=-1, keepdim=True)
            cosine_sims = (text_feat @ img_feat.T).squeeze(0).cpu().numpy()

        ranked = []
        for idx, sim in enumerate(cosine_sims):
            det = valid_dets[idx]
            ranked.append({
                "detection_id": det["detection_id"],
                "class_name": det["class_name"],
                "yolo_confidence": det["confidence"],
                "similarity_score": round(max(0.0, float(sim)), 4),
                "recyclability_status": det.get("recyclability_status") or "Unclassified",
                "clip_alignment": det.get("clip_alignment"),
                "box": det["box"],
            })

        ranked.sort(key=lambda x: x["similarity_score"], reverse=True)
        for rank_i, item in enumerate(ranked[:top_k], start=1):
            item["rank"] = rank_i
        return ranked[:top_k]


clip_service = ClipMultimodalService()
