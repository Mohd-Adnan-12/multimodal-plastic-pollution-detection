"""
SQLAlchemy Database Setup and Models for Analysis History & Analytics.
"""
import uuid
from datetime import datetime, timezone
from sqlalchemy import create_engine, Column, String, Integer, Float, DateTime, Text, JSON
from sqlalchemy.orm import declarative_base, sessionmaker

from app.config import DATABASE_URL

connect_args = {"check_same_thread": False} if DATABASE_URL.startswith("sqlite") else {}
engine = create_engine(DATABASE_URL, connect_args=connect_args)
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)
Base = declarative_base()


class AnalysisRecord(Base):
    __tablename__ = "analysis_records"

    id = Column(String(36), primary_key=True, default=lambda: str(uuid.uuid4()))
    modality = Column(String(20), nullable=False, index=True)  # "image", "video", "text"
    input_name = Column(String(512), nullable=False)  # filename or truncated text snippet
    status = Column(String(32), nullable=False, default="completed")  # "processing", "completed", "failed", "cancelled"
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), index=True)

    # Summary metrics
    total_objects = Column(Integer, default=0)
    unique_tracked_objects = Column(Integer, default=0)
    frames_extracted = Column(Integer, default=0)
    frames_processed = Column(Integer, default=0)
    avg_confidence = Column(Float, nullable=True)
    processing_time_ms = Column(Float, default=0.0)

    # Classification / summary text
    primary_result = Column(String(255), nullable=True)  # e.g., "Plastic Pollution Related" or top category

    # Structured JSON payloads
    category_counts = Column(JSON, default=dict)  # {"plastic-bottles": 3, ...}
    result_payload = Column(JSON, default=dict)   # Full detailed response payload

    # File paths (relative to storage or URL paths)
    original_file_url = Column(String(512), nullable=True)
    processed_file_url = Column(String(512), nullable=True)
    error_message = Column(Text, nullable=True)


def init_db():
    Base.metadata.create_all(bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
