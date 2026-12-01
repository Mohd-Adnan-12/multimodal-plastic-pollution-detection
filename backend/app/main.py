"""
FastAPI Application for Multimodal Plastic Pollution Detection System.
Supports Image Detection, Video Frame Extraction & ByteTrack Tracking,
Natural Language Processing (NLP), Analytics, History, and Report Exports.
"""
import os
import uuid
import shutil
from contextlib import asynccontextmanager
from datetime import datetime, timezone
from pathlib import Path
from typing import Optional, List, Dict, Any

from fastapi import (
    FastAPI,
    File,
    UploadFile,
    Query,
    HTTPException,
    Depends,
    BackgroundTasks,
    status,
)
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse, Response
from fastapi.staticfiles import StaticFiles
from sqlalchemy.orm import Session

from app.config import (
    STORAGE_DIR,
    UPLOAD_IMAGES_DIR,
    ANNOTATED_IMAGES_DIR,
    HEATMAP_IMAGES_DIR,
    UPLOAD_VIDEOS_DIR,
    EXTRACTED_FRAMES_DIR,
    DATASET_INFO,
    MODEL_EVALUATION_METRICS,
    CATEGORY_DESCRIPTIONS,
)
from app.database import init_db, get_db, AnalysisRecord
from app.schemas import (
    ImageAnalysisResult,
    ImageClipSearchRequest,
    ImageClipSearchResponse,
    VideoAnalysisStatus,
    TextAnalysisRequest,
    TextAnalysisResult,
    HistoryRecordSummary,
    CategoryStatItem,
    DashboardStatsResponse,
)
from app.services.yolo_service import yolo_service
from app.services.clip_service import clip_service
from app.services.video_service import video_task_manager
from app.services.report_service import (
    generate_csv_report,
    generate_json_report,
    generate_pdf_report,
)


ALLOWED_IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png"}
MAX_IMAGE_SIZE_BYTES = 20 * 1024 * 1024  # 20 MB

ALLOWED_VIDEO_EXTENSIONS = {".mp4", ".avi", ".mov"}
MAX_VIDEO_SIZE_BYTES = 250 * 1024 * 1024  # 250 MB


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    yolo_service.load_model()
    yield


app = FastAPI(
    title="Multimodal Plastic Pollution Detection System API",
    description="AI-powered environmental monitoring platform for Image, Video, and NLP plastic waste analysis.",
    version="2.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


def _record_to_summary(r: AnalysisRecord) -> HistoryRecordSummary:
    return HistoryRecordSummary(
        id=r.id,
        modality=r.modality,
        input_name=r.input_name,
        status=r.status,
        created_at=r.created_at,
        total_objects=r.total_objects or 0,
        unique_tracked_objects=r.unique_tracked_objects or 0,
        frames_processed=r.frames_processed or 0,
        avg_confidence=r.avg_confidence,
        processing_time_ms=r.processing_time_ms or 0.0,
        primary_result=r.primary_result,
        category_counts=r.category_counts or {},
        original_file_url=r.original_file_url,
        processed_file_url=r.processed_file_url,
    )


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "healthy" if yolo_service.model is not None else "initializing",
        "device": yolo_service.device,
        "model_loaded": yolo_service.model is not None,
        "weights_file": yolo_service.weights_path.name,
        "classes": yolo_service.get_class_names(),
    }


@app.get("/api/v1/system/info", tags=["System"])
def get_system_info():
    """Returns verified dataset info, model evaluation metrics, and live class names."""
    return {
        "device": yolo_service.device,
        "weights_file": yolo_service.weights_path.name,
        "classes": yolo_service.get_class_names(),
        "dataset": DATASET_INFO,
        "model_evaluation": MODEL_EVALUATION_METRICS,
        "technologies": [
            {"name": "Python 3.11", "role": "Core Backend Runtime"},
            {"name": "FastAPI", "role": "REST API & Async Video Pipeline"},
            {"name": "PyTorch", "role": "Deep Learning Inference Engine"},
            {"name": "YOLOv8s (Ultralytics)", "role": "Plastic Object Detection & ByteTrack Tracking"},
            {"name": "OpenCV & FFmpeg", "role": "Video Frame Extraction & H.264 Encoding"},
            {"name": "OpenAI CLIP (ViT-B/32)", "role": "Vision-Language Natural Language Crop Search"},
            {"name": "SQLAlchemy (SQLite)", "role": "Persistent Analysis History & Analytics"},
            {"name": "React.js & Tailwind CSS", "role": "Responsive Environmental UI"},
            {"name": "Recharts & Lucide React", "role": "Interactive Analytics & Iconography"},
        ],
    }


# =====================================================================
# 1. IMAGE DETECTION ENDPOINTS
# =====================================================================
@app.post("/api/v1/images/analyze", response_model=ImageAnalysisResult, tags=["Image Detection"])
async def analyze_image(
    file: UploadFile = File(...),
    confidence_threshold: float = Query(0.25, ge=0.05, le=0.95),
    iou_threshold: float = Query(0.45, ge=0.10, le=0.95),
    enable_clip: bool = Query(True, description="Run OpenAI CLIP zero-shot recyclability reasoning on crops"),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_IMAGE_EXTENSIONS:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Unsupported image format '{ext}'. Allowed formats: JPG, JPEG, PNG.",
        )

    content = await file.read()
    if not content:
        raise HTTPException(status_code=400, detail="Uploaded image file is empty.")
    if len(content) > MAX_IMAGE_SIZE_BYTES:
        raise HTTPException(status_code=400, detail="Image exceeds 20 MB size limit.")

    analysis_id = str(uuid.uuid4())
    safe_name = f"{analysis_id}{ext}"
    orig_path = UPLOAD_IMAGES_DIR / safe_name
    ann_path = ANNOTATED_IMAGES_DIR / f"{analysis_id}_annotated.jpg"
    hm_path = HEATMAP_IMAGES_DIR / f"{analysis_id}_heatmap.jpg"

    orig_path.write_bytes(content)

    try:
        res = yolo_service.detect_image_file(
            image_path=orig_path,
            annotated_output_path=ann_path,
            heatmap_output_path=hm_path,
            confidence_threshold=confidence_threshold,
            iou_threshold=iou_threshold,
        )
    except Exception as e:
        orig_path.unlink(missing_ok=True)
        raise HTTPException(status_code=500, detail=f"Image detection failed: {str(e)}")

    recyclability_summary: Dict[str, int] = dict(res.get("recyclability_summary", {}))
    clip_actually_ran = False
    if enable_clip and res["detections"]:
        recyclability_summary = clip_service.classify_crops(orig_path, res["detections"])
        clip_actually_ran = bool(recyclability_summary)

    orig_url = f"/api/v1/files/uploads/images/{safe_name}"
    ann_url = f"/api/v1/files/annotated/images/{ann_path.name}"
    hm_url = f"/api/v1/files/heatmaps/images/{hm_path.name}"
    now = datetime.now(timezone.utc)

    payload = ImageAnalysisResult(
        analysis_id=analysis_id,
        filename=file.filename or safe_name,
        created_at=now,
        image_width=res["image_width"],
        image_height=res["image_height"],
        total_objects=res["total_objects"],
        avg_confidence=res["avg_confidence"],
        processing_time_ms=res["processing_time_ms"],
        category_counts=res["category_counts"],
        recyclability_summary=recyclability_summary,
        clip_enabled=clip_actually_ran,
        detections=res["detections"],
        original_image_url=orig_url,
        annotated_image_url=ann_url,
        heatmap_image_url=hm_url,
    )

    top_cat = (
        max(res["category_counts"], key=res["category_counts"].get)
        if res["category_counts"]
        else "No plastic detected"
    )
    record = AnalysisRecord(
        id=analysis_id,
        modality="image",
        input_name=file.filename or safe_name,
        status="completed",
        created_at=now,
        total_objects=res["total_objects"],
        avg_confidence=res["avg_confidence"],
        processing_time_ms=res["processing_time_ms"],
        primary_result=f"{top_cat} ({res['total_objects']} objects)",
        category_counts=res["category_counts"],
        result_payload=payload.model_dump(mode="json"),
        original_file_url=orig_url,
        processed_file_url=ann_url,
    )
    db.add(record)
    db.commit()

    return payload


@app.get("/api/v1/images/{analysis_id}", tags=["Image Detection"])
def get_image_result(analysis_id: str, db: Session = Depends(get_db)):
    record = (
        db.query(AnalysisRecord)
        .filter(AnalysisRecord.id == analysis_id, AnalysisRecord.modality == "image")
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Image analysis record not found.")
    return record.result_payload


@app.post("/api/v1/images/{analysis_id}/search", response_model=ImageClipSearchResponse, tags=["Image Detection"])
def search_image_objects_with_clip(
    analysis_id: str,
    request: ImageClipSearchRequest,
    db: Session = Depends(get_db),
):
    """Runs OpenAI CLIP natural language query search across YOLO-detected crops of an analyzed image."""
    record = (
        db.query(AnalysisRecord)
        .filter(AnalysisRecord.id == analysis_id, AnalysisRecord.modality == "image")
        .first()
    )
    if not record or not record.result_payload:
        raise HTTPException(status_code=404, detail="Image analysis record not found.")

    orig_rel = record.original_file_url or ""
    # original_file_url is like /api/v1/files/uploads/images/<filename>
    rel_part = orig_rel.replace("/api/v1/files/", "", 1)
    orig_path = (STORAGE_DIR / rel_part).resolve()
    if not orig_path.is_file():
        raise HTTPException(status_code=404, detail="Original image file no longer exists on disk.")

    detections = record.result_payload.get("detections", [])
    matches = clip_service.search_crops_by_text(
        image_path=orig_path,
        detections=detections,
        query=request.query,
        top_k=request.top_k,
    )
    return ImageClipSearchResponse(
        analysis_id=analysis_id,
        query=request.query,
        total_objects_scanned=len(detections),
        matches=matches,
    )


# =====================================================================
# 2. VIDEO DETECTION & TRACKING ENDPOINTS
# =====================================================================
@app.post("/api/v1/videos/analyze", response_model=VideoAnalysisStatus, tags=["Video Detection"])
async def upload_and_analyze_video(
    background_tasks: BackgroundTasks,
    file: UploadFile = File(...),
    interval_mode: str = Query("seconds", pattern="^(seconds|frames)$"),
    interval_value: float = Query(1.0, ge=0.1, le=300.0),
    confidence_threshold: float = Query(0.25, ge=0.05, le=0.95),
    enable_tracking: bool = Query(True),
    db: Session = Depends(get_db),
):
    ext = Path(file.filename or "").suffix.lower()
    if ext not in ALLOWED_VIDEO_EXTENSIONS:
        raise HTTPException(
            status_code=400,
            detail=f"Unsupported video format '{ext}'. Allowed formats: MP4, AVI, MOV.",
        )

    analysis_id = str(uuid.uuid4())
    safe_name = f"{analysis_id}{ext}"
    video_path = UPLOAD_VIDEOS_DIR / safe_name

    # Stream upload to disk cleanly to handle large videos
    total_bytes = 0
    with video_path.open("wb") as buffer:
        while chunk := await file.read(1024 * 1024):
            total_bytes += len(chunk)
            if total_bytes > MAX_VIDEO_SIZE_BYTES:
                buffer.close()
                video_path.unlink(missing_ok=True)
                raise HTTPException(status_code=400, detail="Video exceeds 250 MB size limit.")
            buffer.write(chunk)

    if total_bytes == 0:
        video_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail="Uploaded video file is empty.")

    try:
        meta = video_task_manager.extract_video_metadata(video_path, file.filename or safe_name)
    except Exception as e:
        video_path.unlink(missing_ok=True)
        raise HTTPException(status_code=400, detail=f"Invalid video file: {str(e)}")

    now = datetime.now(timezone.utc)
    orig_url = f"/api/v1/files/uploads/videos/{safe_name}"

    record = AnalysisRecord(
        id=analysis_id,
        modality="video",
        input_name=file.filename or safe_name,
        status="processing",
        created_at=now,
        primary_result="Processing video...",
        original_file_url=orig_url,
    )
    db.add(record)
    db.commit()

    initial_status = VideoAnalysisStatus(
        analysis_id=analysis_id,
        status="processing",
        stage="validating",
        progress_percent=2.0,
        message="Video validated. Queued for frame extraction...",
        video_metadata=meta,
        tracking_enabled=enable_tracking,
        original_video_url=orig_url,
    )
    video_task_manager.set_status(analysis_id, initial_status)

    background_tasks.add_task(
        video_task_manager.process_video_task,
        analysis_id=analysis_id,
        video_path=video_path,
        original_filename=file.filename or safe_name,
        interval_mode=interval_mode,
        interval_value=interval_value,
        confidence_threshold=confidence_threshold,
        enable_tracking=enable_tracking,
    )

    return initial_status


@app.get("/api/v1/videos/{analysis_id}/status", response_model=VideoAnalysisStatus, tags=["Video Detection"])
def get_video_status(analysis_id: str, db: Session = Depends(get_db)):
    live_status = video_task_manager.get_status(analysis_id)
    if live_status is not None:
        return live_status

    record = (
        db.query(AnalysisRecord)
        .filter(AnalysisRecord.id == analysis_id, AnalysisRecord.modality == "video")
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Video analysis not found.")

    if record.result_payload:
        return VideoAnalysisStatus(**record.result_payload)

    return VideoAnalysisStatus(
        analysis_id=record.id,
        status=record.status,
        stage=record.status,
        progress_percent=100.0 if record.status == "completed" else 0.0,
        message=record.error_message or record.primary_result or "",
        original_video_url=record.original_file_url,
        processed_video_url=record.processed_file_url,
    )


@app.post("/api/v1/videos/{analysis_id}/cancel", tags=["Video Detection"])
def cancel_video_processing(analysis_id: str):
    ok = video_task_manager.cancel_task(analysis_id)
    if not ok:
        raise HTTPException(status_code=404, detail="Active video task not found.")
    return {"success": True, "message": "Cancellation requested."}


@app.get("/api/v1/videos/{analysis_id}/frames/download", tags=["Video Detection"])
def download_extracted_frames(analysis_id: str):
    zip_path = EXTRACTED_FRAMES_DIR / f"{analysis_id}_frames.zip"
    if not zip_path.exists():
        raise HTTPException(status_code=404, detail="Extracted frames archive not found.")
    return FileResponse(
        path=zip_path,
        media_type="application/zip",
        filename=f"video_{analysis_id[:8]}_frames.zip",
    )


# =====================================================================
# 3. NATURAL LANGUAGE TEXT ANALYSIS (NLP) ENDPOINTS
# =====================================================================
@app.post("/api/v1/text/analyze", response_model=TextAnalysisResult, tags=["Text Analysis (NLP)"])
def analyze_text(request: TextAnalysisRequest, db: Session = Depends(get_db)):
    from app.services.nlp_service import nlp_service
    analysis_id = str(uuid.uuid4())
    now = datetime.now(timezone.utc)
    res = nlp_service.analyze(request.text)

    payload = TextAnalysisResult(
        analysis_id=analysis_id,
        created_at=now,
        **res,
    )

    cat_counts = {cat: 1 for cat in res["identified_plastic_categories"]}
    snippet = request.text.strip()
    if len(snippet) > 90:
        snippet = snippet[:87] + "..."

    record = AnalysisRecord(
        id=analysis_id,
        modality="text",
        input_name=snippet,
        status="completed",
        created_at=now,
        total_objects=len(res["identified_plastic_categories"]),
        avg_confidence=res["classification_confidence"],
        processing_time_ms=res["processing_time_ms"],
        primary_result=res["classification"],
        category_counts=cat_counts,
        result_payload=payload.model_dump(mode="json"),
    )
    db.add(record)
    db.commit()

    return payload


@app.get("/api/v1/text/{analysis_id}", tags=["Text Analysis (NLP)"])
def get_text_result(analysis_id: str, db: Session = Depends(get_db)):
    record = (
        db.query(AnalysisRecord)
        .filter(AnalysisRecord.id == analysis_id, AnalysisRecord.modality == "text")
        .first()
    )
    if not record:
        raise HTTPException(status_code=404, detail="Text analysis record not found.")
    return record.result_payload


# =====================================================================
# 4. PLASTIC CATEGORIES, DASHBOARD, HISTORY & ANALYTICS
# =====================================================================
@app.get("/api/v1/categories", response_model=List[CategoryStatItem], tags=["Categories"])
def get_plastic_categories(db: Session = Depends(get_db)):
    """Retrieves class names dynamically from the trained YOLO model and aggregates real detection counts."""
    class_names = yolo_service.get_class_names()
    records = db.query(AnalysisRecord).filter(AnalysisRecord.status == "completed").all()

    totals: Dict[str, int] = {name: 0 for name in class_names}
    for r in records:
        if r.modality in ("image", "video") and r.category_counts:
            for k, v in r.category_counts.items():
                if k in totals:
                    totals[k] += int(v)

    grand_total = sum(totals.values())
    items: List[CategoryStatItem] = []
    for idx, name in enumerate(class_names):
        cnt = totals[name]
        pct = round((cnt / grand_total) * 100.0, 2) if grand_total > 0 else 0.0
        items.append(
            CategoryStatItem(
                class_id=idx,
                name=name,
                description=CATEGORY_DESCRIPTIONS.get(
                    name, "Supported plastic waste category from the trained YOLOv8 model."
                ),
                total_detections=cnt,
                percentage=pct,
                sample_image_url=None,
            )
        )
    return items


@app.get("/api/v1/dashboard", response_model=DashboardStatsResponse, tags=["Dashboard & Analytics"])
def get_dashboard_stats(db: Session = Depends(get_db)):
    """Aggregates 100% real statistics from the database for Dashboard & Analytics."""
    records = (
        db.query(AnalysisRecord)
        .filter(AnalysisRecord.status == "completed")
        .order_by(AnalysisRecord.created_at.desc())
        .all()
    )

    total_images = sum(1 for r in records if r.modality == "image")
    total_videos = sum(1 for r in records if r.modality == "video")
    total_texts = sum(1 for r in records if r.modality == "text")
    total_objects = sum((r.total_objects or 0) for r in records if r.modality in ("image", "video"))
    total_frames = sum((r.frames_processed or 0) for r in records if r.modality == "video")

    # Category distribution across images & videos
    cat_agg: Dict[str, int] = {}
    img_cat_agg: Dict[str, int] = {}
    vid_cat_agg: Dict[str, int] = {}
    text_cls_agg: Dict[str, int] = {}
    daily_agg: Dict[str, Dict[str, Any]] = {}

    for r in records:
        day_str = r.created_at.strftime("%Y-%m-%d") if r.created_at else "Unknown"
        if day_str not in daily_agg:
            daily_agg[day_str] = {"date": day_str, "image": 0, "video": 0, "text": 0, "detections": 0}
        daily_agg[day_str][r.modality] = daily_agg[day_str].get(r.modality, 0) + 1

        if r.modality in ("image", "video"):
            daily_agg[day_str]["detections"] += (r.total_objects or 0)
            for k, v in (r.category_counts or {}).items():
                cat_agg[k] = cat_agg.get(k, 0) + int(v)
                if r.modality == "image":
                    img_cat_agg[k] = img_cat_agg.get(k, 0) + int(v)
                else:
                    vid_cat_agg[k] = vid_cat_agg.get(k, 0) + int(v)
        elif r.modality == "text":
            cls_name = r.primary_result or "Unknown"
            text_cls_agg[cls_name] = text_cls_agg.get(cls_name, 0) + 1

    all_cats = sorted(set(cat_agg.keys()) | set(yolo_service.get_class_names()))
    category_distribution = [
        {"category": c, "count": cat_agg.get(c, 0)}
        for c in all_cats
        if cat_agg.get(c, 0) > 0
    ]

    modality_comparison = [
        {
            "modality": "Image",
            "analyses": total_images,
            "objects_detected": sum(img_cat_agg.values()),
        },
        {
            "modality": "Video",
            "analyses": total_videos,
            "objects_detected": sum(vid_cat_agg.values()),
        },
        {
            "modality": "Text (NLP)",
            "analyses": total_texts,
            "objects_detected": sum((r.total_objects or 0) for r in records if r.modality == "text"),
        },
    ]

    text_classification_distribution = [
        {"classification": k, "count": v} for k, v in text_cls_agg.items()
    ]

    activity_over_time = sorted(daily_agg.values(), key=lambda x: x["date"])
    recent_activities = [_record_to_summary(r) for r in records[:8]]

    return DashboardStatsResponse(
        total_images_analyzed=total_images,
        total_videos_analyzed=total_videos,
        total_text_analyses=total_texts,
        total_plastic_objects_detected=total_objects,
        total_video_frames_processed=total_frames,
        category_distribution=category_distribution,
        modality_comparison=modality_comparison,
        text_classification_distribution=text_classification_distribution,
        activity_over_time=activity_over_time,
        recent_activities=recent_activities,
        model_evaluation=MODEL_EVALUATION_METRICS,
    )


@app.get("/api/v1/history", tags=["History"])
def get_analysis_history(
    modality: Optional[str] = Query(None, pattern="^(image|video|text)$"),
    search: Optional[str] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    sort_by: str = Query("newest", pattern="^(newest|oldest|objects)$"),
    page: int = Query(1, ge=1),
    page_size: int = Query(10, ge=1, le=100),
    db: Session = Depends(get_db),
):
    query = db.query(AnalysisRecord)

    if modality:
        query = query.filter(AnalysisRecord.modality == modality)
    if search:
        like_pat = f"%{search.strip()}%"
        query = query.filter(
            (AnalysisRecord.input_name.ilike(like_pat))
            | (AnalysisRecord.primary_result.ilike(like_pat))
        )
    if date_from:
        try:
            dt_from = datetime.fromisoformat(date_from)
            query = query.filter(AnalysisRecord.created_at >= dt_from)
        except ValueError:
            pass
    if date_to:
        try:
            dt_to = datetime.fromisoformat(date_to + "T23:59:59")
            query = query.filter(AnalysisRecord.created_at <= dt_to)
        except ValueError:
            pass

    if sort_by == "oldest":
        query = query.order_by(AnalysisRecord.created_at.asc())
    elif sort_by == "objects":
        query = query.order_by(AnalysisRecord.total_objects.desc())
    else:
        query = query.order_by(AnalysisRecord.created_at.desc())

    total = query.count()
    items = query.offset((page - 1) * page_size).limit(page_size).all()

    return {
        "total": total,
        "page": page,
        "page_size": page_size,
        "items": [_record_to_summary(r) for r in items],
    }


@app.get("/api/v1/history/{analysis_id}", tags=["History"])
def get_history_detail(analysis_id: str, db: Session = Depends(get_db)):
    record = db.query(AnalysisRecord).filter(AnalysisRecord.id == analysis_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Analysis record not found.")
    return {
        "summary": _record_to_summary(record),
        "details": record.result_payload,
    }


@app.delete("/api/v1/history/{analysis_id}", tags=["History"])
def delete_history_record(analysis_id: str, db: Session = Depends(get_db)):
    record = db.query(AnalysisRecord).filter(AnalysisRecord.id == analysis_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Analysis record not found.")

    # Clean up stored artifacts if present
    frames_dir = EXTRACTED_FRAMES_DIR / analysis_id
    if frames_dir.exists():
        shutil.rmtree(frames_dir, ignore_errors=True)
    zip_path = EXTRACTED_FRAMES_DIR / f"{analysis_id}_frames.zip"
    zip_path.unlink(missing_ok=True)

    db.delete(record)
    db.commit()
    return {"success": True, "deleted_id": analysis_id}


# =====================================================================
# 5. REPORTS & EXPORT ENDPOINTS
# =====================================================================
@app.get("/api/v1/reports/export", tags=["Reports"])
def export_report(
    format: str = Query("csv", pattern="^(csv|json|pdf)$"),
    analysis_id: Optional[str] = Query(None),
    modality: Optional[str] = Query(None, pattern="^(image|video|text)$"),
    db: Session = Depends(get_db),
):
    query = db.query(AnalysisRecord).filter(AnalysisRecord.status == "completed")
    if analysis_id:
        query = query.filter(AnalysisRecord.id == analysis_id)
    elif modality:
        query = query.filter(AnalysisRecord.modality == modality)

    records = query.order_by(AnalysisRecord.created_at.desc()).all()
    if not records:
        raise HTTPException(status_code=404, detail="No completed analysis records found to export.")

    prefix = f"analysis_{analysis_id[:8]}" if analysis_id else f"multimodal_{modality or 'all'}"

    if format == "csv":
        csv_text = generate_csv_report(records)
        return Response(
            content=csv_text,
            media_type="text/csv",
            headers={"Content-Disposition": f'attachment; filename="{prefix}_report.csv"'},
        )
    elif format == "json":
        json_text = generate_json_report(records)
        return Response(
            content=json_text,
            media_type="application/json",
            headers={"Content-Disposition": f'attachment; filename="{prefix}_report.json"'},
        )
    else:
        pdf_bytes = generate_pdf_report(records)
        return Response(
            content=pdf_bytes,
            media_type="application/pdf",
            headers={"Content-Disposition": f'attachment; filename="{prefix}_report.pdf"'},
        )


# =====================================================================
# 6. SECURE STATIC FILE SERVING (IMAGES, FRAMES, ANNOTATED VIDEOS)
# =====================================================================
@app.get("/api/v1/files/{file_path:path}", tags=["Files"])
def serve_storage_file(file_path: str):
    target = (STORAGE_DIR / file_path).resolve()
    if not str(target).startswith(str(STORAGE_DIR.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(path=target)


# =====================================================================
# 7. SERVE BUILT REACT FRONTEND (FOR SINGLE-CONTAINER RENDER DEPLOY)
# =====================================================================
_default_dist = Path(__file__).resolve().parent.parent.parent / "frontend" / "dist"
FRONTEND_DIST_DIR = Path(os.getenv("FRONTEND_DIST_DIR", str(_default_dist)))

if FRONTEND_DIST_DIR.is_dir():
    assets_dir = FRONTEND_DIST_DIR / "assets"
    if assets_dir.is_dir():
        app.mount("/assets", StaticFiles(directory=str(assets_dir)), name="frontend-assets")

    @app.get("/{full_path:path}", include_in_schema=False)
    def serve_react_spa(full_path: str):
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=404, detail="Not found.")
        candidate = (FRONTEND_DIST_DIR / full_path).resolve()
        if full_path and str(candidate).startswith(str(FRONTEND_DIST_DIR.resolve())) and candidate.is_file():
            return FileResponse(path=candidate)
        return FileResponse(path=FRONTEND_DIST_DIR / "index.html")
