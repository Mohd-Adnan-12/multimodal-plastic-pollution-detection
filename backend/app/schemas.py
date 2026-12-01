"""
Pydantic Schemas for Multimodal Plastic Pollution Detection System.
"""
from typing import List, Optional, Dict, Any
from datetime import datetime
from pydantic import BaseModel, Field


class BoundingBox(BaseModel):
    x1: float
    y1: float
    x2: float
    y2: float
    width: float
    height: float


class ImageDetectionItem(BaseModel):
    detection_id: int
    class_id: int
    class_name: str
    confidence: float
    box: BoundingBox
    clip_alignment: Optional[str] = None
    clip_confidence: Optional[float] = None
    recyclability_status: Optional[str] = None


class ImageAnalysisResult(BaseModel):
    analysis_id: str
    filename: str
    created_at: datetime
    image_width: int
    image_height: int
    total_objects: int
    avg_confidence: Optional[float] = None
    processing_time_ms: float
    category_counts: Dict[str, int]
    recyclability_summary: Dict[str, int] = Field(default_factory=dict)
    clip_enabled: bool = False
    detections: List[ImageDetectionItem]
    original_image_url: str
    annotated_image_url: str
    heatmap_image_url: Optional[str] = None


class ImageClipSearchRequest(BaseModel):
    query: str = Field(..., min_length=2, max_length=300)
    top_k: int = Field(5, ge=1, le=20)


class ImageClipSearchMatch(BaseModel):
    rank: int
    detection_id: int
    class_name: str
    yolo_confidence: float
    similarity_score: float
    recyclability_status: str
    clip_alignment: Optional[str] = None
    box: BoundingBox


class ImageClipSearchResponse(BaseModel):
    analysis_id: str
    query: str
    total_objects_scanned: int
    matches: List[ImageClipSearchMatch]


class VideoMetadata(BaseModel):
    filename: str
    file_size_bytes: int
    duration_seconds: float
    width: int
    height: int
    fps: float
    total_frames: int


class FrameDetectionItem(BaseModel):
    detection_id: int
    track_id: Optional[int] = None
    class_id: int
    class_name: str
    confidence: float
    recyclability_status: Optional[str] = None
    box: BoundingBox


class VideoFrameResult(BaseModel):
    frame_index: int
    extracted_index: int
    timestamp_seconds: float
    timestamp_formatted: str
    frame_image_url: str
    annotated_frame_url: str
    heatmap_frame_url: Optional[str] = None
    detections_count: int
    categories: List[str]
    avg_confidence: Optional[float] = None
    detections: List[FrameDetectionItem]


class VideoAnalysisStatus(BaseModel):
    analysis_id: str
    status: str  # "processing", "completed", "failed", "cancelled"
    stage: str   # "validating", "extracting_frames", "detecting_objects", "generating_video", "completed"
    progress_percent: float
    message: str
    video_metadata: Optional[VideoMetadata] = None
    frames_extracted: int = 0
    frames_processed: int = 0
    total_frame_detections: int = 0
    unique_tracked_objects: int = 0
    tracking_enabled: bool = False
    category_counts: Dict[str, int] = Field(default_factory=dict)
    unique_category_counts: Dict[str, int] = Field(default_factory=dict)
    recyclability_summary: Dict[str, int] = Field(default_factory=dict)
    avg_confidence: Optional[float] = None
    processing_time_ms: float = 0.0
    original_video_url: Optional[str] = None
    processed_video_url: Optional[str] = None
    frames: List[VideoFrameResult] = Field(default_factory=list)
    error_message: Optional[str] = None


class TextAnalysisRequest(BaseModel):
    text: str = Field(..., min_length=3, max_length=10000)


class KeywordItem(BaseModel):
    keyword: str
    count: int
    category: str  # "plastic_item", "environment", "pollution_action"


class EntityItem(BaseModel):
    text: str
    entity_type: str  # "Location", "Waste Material", "Pollution Source", "Environmental Condition", "Organization"


class TextAnalysisResult(BaseModel):
    analysis_id: str
    created_at: datetime
    submitted_text: str
    word_count: int
    char_count: int
    classification: str  # "Plastic Pollution Related", "Other Environmental Pollution", "Not Plastic Pollution Related"
    classification_method: str
    classification_confidence: Optional[float] = None
    identified_plastic_categories: List[str]
    keywords: List[KeywordItem]
    key_phrases: List[str]
    entities: List[EntityItem]
    environmental_contexts: List[str]
    summary: str
    recommendations: List[str]
    processing_time_ms: float


class HistoryRecordSummary(BaseModel):
    id: str
    modality: str
    input_name: str
    status: str
    created_at: datetime
    total_objects: int
    unique_tracked_objects: int
    frames_processed: int
    avg_confidence: Optional[float] = None
    processing_time_ms: float
    primary_result: Optional[str] = None
    category_counts: Dict[str, int]
    original_file_url: Optional[str] = None
    processed_file_url: Optional[str] = None


class CategoryStatItem(BaseModel):
    class_id: int
    name: str
    description: str
    total_detections: int
    percentage: float
    sample_image_url: Optional[str] = None


class DashboardStatsResponse(BaseModel):
    total_images_analyzed: int
    total_videos_analyzed: int
    total_text_analyses: int
    total_plastic_objects_detected: int
    total_video_frames_processed: int
    category_distribution: List[Dict[str, Any]]
    modality_comparison: List[Dict[str, Any]]
    text_classification_distribution: List[Dict[str, Any]]
    activity_over_time: List[Dict[str, Any]]
    recent_activities: List[HistoryRecordSummary]
    model_evaluation: Dict[str, Any]
