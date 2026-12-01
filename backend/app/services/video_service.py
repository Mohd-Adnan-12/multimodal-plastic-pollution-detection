"""
Video Processing Service:
Upload -> Validate -> Extract Frames -> YOLOv8 Detection & ByteTrack Tracking ->
Annotate Frames -> Generate Browser-Playable H.264 Video -> Store Analytics.
"""
import subprocess
import time
import threading
import zipfile
from pathlib import Path
from typing import Dict, List, Optional, Any

import cv2
import imageio_ffmpeg

from app.config import (
    EXTRACTED_FRAMES_DIR,
    ANNOTATED_VIDEOS_DIR,
)
from app.database import SessionLocal, AnalysisRecord
from app.schemas import (
    BoundingBox,
    FrameDetectionItem,
    VideoFrameResult,
    VideoMetadata,
    VideoAnalysisStatus,
)
from app.services.yolo_service import yolo_service, get_recyclability_status


def _format_timestamp(seconds: float) -> str:
    mins = int(seconds // 60)
    secs = seconds % 60
    return f"{mins:02d}:{secs:05.2f}"


class VideoTaskManager:
    def __init__(self):
        self._tasks: Dict[str, VideoAnalysisStatus] = {}
        self._cancel_flags: Dict[str, bool] = {}
        self._lock = threading.Lock()

    def get_status(self, analysis_id: str) -> Optional[VideoAnalysisStatus]:
        with self._lock:
            return self._tasks.get(analysis_id)

    def set_status(self, analysis_id: str, status_obj: VideoAnalysisStatus):
        with self._lock:
            self._tasks[analysis_id] = status_obj

    def cancel_task(self, analysis_id: str) -> bool:
        with self._lock:
            if analysis_id in self._tasks:
                self._cancel_flags[analysis_id] = True
                return True
            return False

    def is_cancelled(self, analysis_id: str) -> bool:
        with self._lock:
            return self._cancel_flags.get(analysis_id, False)

    @staticmethod
    def extract_video_metadata(video_path: Path, original_filename: str) -> VideoMetadata:
        cap = cv2.VideoCapture(str(video_path))
        if not cap.isOpened():
            raise ValueError("Unable to open video file. Unsupported or corrupted format.")

        fps = float(cap.get(cv2.CAP_PROP_FPS) or 25.0)
        if fps <= 0:
            fps = 25.0
        total_frames = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) or 0)
        width = int(cap.get(cv2.CAP_PROP_FRAME_WIDTH) or 0)
        height = int(cap.get(cv2.CAP_PROP_FRAME_HEIGHT) or 0)
        duration = round(total_frames / fps, 2) if total_frames > 0 else 0.0
        cap.release()

        if width == 0 or height == 0 or total_frames == 0:
            raise ValueError("Video contains no readable frames.")

        return VideoMetadata(
            filename=original_filename,
            file_size_bytes=video_path.stat().st_size,
            duration_seconds=duration,
            width=width,
            height=height,
            fps=round(fps, 2),
            total_frames=total_frames,
        )

    def process_video_task(
        self,
        analysis_id: str,
        video_path: Path,
        original_filename: str,
        interval_mode: str,
        interval_value: float,
        confidence_threshold: float,
        enable_tracking: bool,
    ):
        start_t = time.perf_counter()
        db = SessionLocal()
        try:
            # 1. Validate & Read Metadata
            meta = self.extract_video_metadata(video_path, original_filename)
            status_obj = VideoAnalysisStatus(
                analysis_id=analysis_id,
                status="processing",
                stage="extracting_frames",
                progress_percent=5.0,
                message="Extracting frames from video...",
                video_metadata=meta,
                tracking_enabled=enable_tracking,
                original_video_url=f"/api/v1/files/uploads/videos/{video_path.name}",
            )
            self.set_status(analysis_id, status_obj)

            # Determine frame stride
            if interval_mode == "seconds":
                stride = max(1, int(round(meta.fps * max(0.1, interval_value))))
            else:
                stride = max(1, int(round(interval_value)))

            # Create per-analysis frame directories
            raw_frames_dir = EXTRACTED_FRAMES_DIR / analysis_id / "raw"
            ann_frames_dir = EXTRACTED_FRAMES_DIR / analysis_id / "annotated"
            hm_frames_dir = EXTRACTED_FRAMES_DIR / analysis_id / "heatmap"
            raw_frames_dir.mkdir(parents=True, exist_ok=True)
            ann_frames_dir.mkdir(parents=True, exist_ok=True)
            hm_frames_dir.mkdir(parents=True, exist_ok=True)

            # 2. Extract Frames using OpenCV
            cap = cv2.VideoCapture(str(video_path))
            extracted_frames: List[Dict[str, Any]] = []
            frame_idx = 0
            extracted_count = 0

            while True:
                if self.is_cancelled(analysis_id):
                    cap.release()
                    self._mark_cancelled(db, analysis_id, status_obj)
                    return

                ret, frame = cap.read()
                if not ret:
                    break

                if frame_idx % stride == 0:
                    extracted_count += 1
                    ts_sec = round(frame_idx / meta.fps, 2)
                    raw_frame_name = f"frame_{extracted_count:04d}.jpg"
                    raw_frame_path = raw_frames_dir / raw_frame_name
                    cv2.imwrite(str(raw_frame_path), frame)

                    extracted_frames.append({
                        "frame_index": frame_idx,
                        "extracted_index": extracted_count,
                        "timestamp_seconds": ts_sec,
                        "timestamp_formatted": _format_timestamp(ts_sec),
                        "raw_path": raw_frame_path,
                        "raw_url": f"/api/v1/files/frames/{analysis_id}/raw/{raw_frame_name}",
                    })

                frame_idx += 1

            cap.release()

            if not extracted_frames:
                raise ValueError("No frames could be extracted from the video.")

            status_obj.frames_extracted = len(extracted_frames)
            status_obj.stage = "detecting_objects"
            status_obj.progress_percent = 25.0
            status_obj.message = (
                f"Extracted {len(extracted_frames)} frames. Running YOLOv8 "
                f"{'+ ByteTrack ' if enable_tracking else ''}inference..."
            )
            self.set_status(analysis_id, status_obj)

            # 3. AI Detection & Optional ByteTrack Tracking across extracted frames
            frame_results: List[VideoFrameResult] = []
            category_counts: Dict[str, int] = {}
            recyclability_summary: Dict[str, int] = {}
            unique_track_ids: Dict[int, str] = {}  # track_id -> class_name
            all_confidences: List[float] = []
            total_detections = 0

            # Reset tracker state for a clean video run by creating a fresh YOLO instance if tracking
            # or passing persist=True on a per-run predictor; using yolo_service.model directly
            # with persist=True works well if we reset predictor tracker on first frame.
            model = yolo_service.model
            if enable_tracking and getattr(model, "predictor", None) is not None:
                model.predictor = None

            total_ext = len(extracted_frames)
            for idx, f_info in enumerate(extracted_frames):
                if self.is_cancelled(analysis_id):
                    self._mark_cancelled(db, analysis_id, status_obj)
                    return

                img_bgr = cv2.imread(str(f_info["raw_path"]))
                img_h, img_w = img_bgr.shape[:2]

                if enable_tracking:
                    tracker_cfg = str(Path(__file__).resolve().parent.parent / "bytetrack_plastic.yaml")
                    try:
                        res = model.track(
                            source=img_bgr,
                            conf=confidence_threshold,
                            persist=True,
                            tracker=tracker_cfg,
                            verbose=False,
                            device=yolo_service.device,
                        )[0]
                        # If ByteTrack suppressed detections due to large frame intervals,
                        # fall back to standard YOLO predict() so valid detections are never lost.
                        if len(res.boxes) == 0:
                            res = model.predict(
                                source=img_bgr,
                                conf=confidence_threshold,
                                verbose=False,
                                device=yolo_service.device,
                            )[0]
                    except Exception:
                        res = model.predict(
                            source=img_bgr,
                            conf=confidence_threshold,
                            verbose=False,
                            device=yolo_service.device,
                        )[0]
                else:
                    res = model.predict(
                        source=img_bgr,
                        conf=confidence_threshold,
                        verbose=False,
                        device=yolo_service.device,
                    )[0]

                annotated_bgr = img_bgr.copy()
                frame_dets: List[FrameDetectionItem] = []
                frame_cats: List[str] = []
                frame_confs: List[float] = []

                boxes = res.boxes
                for det_i, box in enumerate(boxes):
                    x1, y1, x2, y2 = map(float, box.xyxy[0].tolist())
                    x1 = max(0.0, min(float(img_w), x1))
                    y1 = max(0.0, min(float(img_h), y1))
                    x2 = max(0.0, min(float(img_w), x2))
                    y2 = max(0.0, min(float(img_h), y2))

                    cls_id = int(box.cls[0].item())
                    cls_name = model.names.get(cls_id, f"class_{cls_id}")
                    conf = float(box.conf[0].item())
                    rec_status = get_recyclability_status(cls_name)
                    track_id = (
                        int(box.id[0].item())
                        if (enable_tracking and box.id is not None)
                        else None
                    )

                    total_detections += 1
                    frame_confs.append(conf)
                    all_confidences.append(conf)
                    category_counts[cls_name] = category_counts.get(cls_name, 0) + 1
                    recyclability_summary[rec_status] = recyclability_summary.get(rec_status, 0) + 1
                    if cls_name not in frame_cats:
                        frame_cats.append(cls_name)

                    if track_id is not None and track_id not in unique_track_ids:
                        unique_track_ids[track_id] = cls_name

                    frame_dets.append(
                        FrameDetectionItem(
                            detection_id=det_i + 1,
                            track_id=track_id,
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

                    label_str = (
                        f"ID#{track_id} {cls_name} {conf * 100:.0f}%"
                        if track_id is not None
                        else f"{cls_name} {conf * 100:.0f}%"
                    )
                    yolo_service._draw_box(
                        annotated_bgr,
                        int(x1),
                        int(y1),
                        int(x2),
                        int(y2),
                        label_str,
                        cls_id,
                    )

                # Overlay timestamp & live count badge on annotated frame
                badge_text = (
                    f"Frame #{f_info['extracted_index']} | {f_info['timestamp_formatted']} | "
                    f"Objects: {len(frame_dets)}"
                )
                cv2.rectangle(annotated_bgr, (8, 8), (440, 36), (20, 83, 45), -1)
                cv2.putText(
                    annotated_bgr,
                    badge_text,
                    (16, 28),
                    cv2.FONT_HERSHEY_SIMPLEX,
                    0.55,
                    (255, 255, 255),
                    1,
                    cv2.LINE_AA,
                )

                ann_name = f"ann_{f_info['extracted_index']:04d}.jpg"
                ann_path = ann_frames_dir / ann_name
                cv2.imwrite(str(ann_path), annotated_bgr)

                hm_name = f"hm_{f_info['extracted_index']:04d}.jpg"
                hm_path = hm_frames_dir / hm_name
                heatmap_bgr = yolo_service.generate_confidence_heatmap(img_bgr, boxes)
                cv2.imwrite(str(hm_path), heatmap_bgr)

                frame_results.append(
                    VideoFrameResult(
                        frame_index=f_info["frame_index"],
                        extracted_index=f_info["extracted_index"],
                        timestamp_seconds=f_info["timestamp_seconds"],
                        timestamp_formatted=f_info["timestamp_formatted"],
                        frame_image_url=f_info["raw_url"],
                        annotated_frame_url=f"/api/v1/files/frames/{analysis_id}/annotated/{ann_name}",
                        heatmap_frame_url=f"/api/v1/files/frames/{analysis_id}/heatmap/{hm_name}",
                        detections_count=len(frame_dets),
                        categories=frame_cats,
                        avg_confidence=round(sum(frame_confs) / len(frame_confs), 4)
                        if frame_confs
                        else None,
                        detections=frame_dets,
                    )
                )

                # Update progress (25% -> 82%)
                status_obj.frames_processed = idx + 1
                status_obj.total_frame_detections = total_detections
                status_obj.progress_percent = round(25.0 + ((idx + 1) / total_ext) * 57.0, 1)
                status_obj.message = f"Processed frame {idx + 1} of {total_ext}..."
                self.set_status(analysis_id, status_obj)

            # 4. Generate Annotated Video preserving duration
            status_obj.stage = "generating_video"
            status_obj.progress_percent = 85.0
            status_obj.message = "Encoding annotated video..."
            self.set_status(analysis_id, status_obj)

            raw_out_mp4 = ANNOTATED_VIDEOS_DIR / f"{analysis_id}_raw.mp4"
            final_out_mp4 = ANNOTATED_VIDEOS_DIR / f"{analysis_id}.mp4"

            # Calculate output FPS so that total extracted frames span the original video duration
            output_fps = (
                max(1.0, len(extracted_frames) / meta.duration_seconds)
                if meta.duration_seconds > 0
                else min(meta.fps, 10.0)
            )
            fourcc = cv2.VideoWriter_fourcc(*"mp4v")
            writer = cv2.VideoWriter(str(raw_out_mp4), fourcc, output_fps, (meta.width, meta.height))

            for f_res in frame_results:
                ann_file = ann_frames_dir / f"ann_{f_res.extracted_index:04d}.jpg"
                frame_img = cv2.imread(str(ann_file))
                if frame_img is not None:
                    if frame_img.shape[1] != meta.width or frame_img.shape[0] != meta.height:
                        frame_img = cv2.resize(frame_img, (meta.width, meta.height))
                    writer.write(frame_img)
            writer.release()

            # Transcode to browser-compatible H.264 using imageio-ffmpeg
            try:
                ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
                cmd = [
                    ffmpeg_exe,
                    "-y",
                    "-i",
                    str(raw_out_mp4),
                    "-c:v",
                    "libx264",
                    "-pix_fmt",
                    "yuv420p",
                    "-movflags",
                    "+faststart",
                    str(final_out_mp4),
                ]
                subprocess.run(cmd, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
                raw_out_mp4.unlink(missing_ok=True)
            except Exception as ffmpeg_err:
                print(f"[VideoService] FFmpeg transcode fallback to raw mp4: {ffmpeg_err}")
                raw_out_mp4.rename(final_out_mp4)

            # Create ZIP archive of extracted & annotated frames for download
            frames_zip_path = EXTRACTED_FRAMES_DIR / f"{analysis_id}_frames.zip"
            with zipfile.ZipFile(frames_zip_path, "w", zipfile.ZIP_DEFLATED) as zf:
                for p in sorted(ann_frames_dir.glob("*.jpg")):
                    zf.write(p, arcname=f"annotated/{p.name}")
                for p in sorted(raw_frames_dir.glob("*.jpg")):
                    zf.write(p, arcname=f"raw/{p.name}")

            # Build unique category counts from ByteTrack IDs
            unique_cat_counts: Dict[str, int] = {}
            for _, cname in unique_track_ids.items():
                unique_cat_counts[cname] = unique_cat_counts.get(cname, 0) + 1

            elapsed_ms = round((time.perf_counter() - start_t) * 1000.0, 2)
            avg_conf = round(sum(all_confidences) / len(all_confidences), 4) if all_confidences else None

            status_obj.status = "completed"
            status_obj.stage = "completed"
            status_obj.progress_percent = 100.0
            status_obj.message = "Video analysis completed successfully."
            status_obj.total_frame_detections = total_detections
            status_obj.unique_tracked_objects = len(unique_track_ids) if enable_tracking else 0
            status_obj.category_counts = category_counts
            status_obj.unique_category_counts = unique_cat_counts
            status_obj.recyclability_summary = recyclability_summary
            status_obj.avg_confidence = avg_conf
            status_obj.processing_time_ms = elapsed_ms
            status_obj.processed_video_url = f"/api/v1/files/annotated/videos/{final_out_mp4.name}"
            status_obj.frames = frame_results
            self.set_status(analysis_id, status_obj)

            # Persist to DB
            record = db.query(AnalysisRecord).filter(AnalysisRecord.id == analysis_id).first()
            if record:
                record.status = "completed"
                record.total_objects = total_detections
                record.unique_tracked_objects = status_obj.unique_tracked_objects
                record.frames_extracted = len(extracted_frames)
                record.frames_processed = len(frame_results)
                record.avg_confidence = avg_conf
                record.processing_time_ms = elapsed_ms
                top_cat = max(category_counts, key=category_counts.get) if category_counts else "No plastic detected"
                record.primary_result = f"{top_cat} ({total_detections} detections)"
                record.category_counts = category_counts
                record.processed_file_url = status_obj.processed_video_url
                record.result_payload = status_obj.model_dump(mode="json")
                db.commit()

        except Exception as e:
            err_msg = str(e)
            print(f"[VideoService] Error processing video {analysis_id}: {err_msg}")
            failed_status = self.get_status(analysis_id) or VideoAnalysisStatus(
                analysis_id=analysis_id,
                status="failed",
                stage="failed",
                progress_percent=0.0,
                message=f"Video processing failed: {err_msg}",
            )
            failed_status.status = "failed"
            failed_status.stage = "failed"
            failed_status.error_message = err_msg
            failed_status.message = f"Failed: {err_msg}"
            self.set_status(analysis_id, failed_status)

            record = db.query(AnalysisRecord).filter(AnalysisRecord.id == analysis_id).first()
            if record:
                record.status = "failed"
                record.error_message = err_msg
                db.commit()
        finally:
            db.close()

    def _mark_cancelled(self, db, analysis_id: str, status_obj: VideoAnalysisStatus):
        status_obj.status = "cancelled"
        status_obj.stage = "cancelled"
        status_obj.message = "Video processing cancelled by user."
        self.set_status(analysis_id, status_obj)
        record = db.query(AnalysisRecord).filter(AnalysisRecord.id == analysis_id).first()
        if record:
            record.status = "cancelled"
            record.error_message = "Cancelled by user"
            db.commit()


video_task_manager = VideoTaskManager()
