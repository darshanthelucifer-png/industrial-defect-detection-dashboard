"""
SQLAlchemy ORM models for the QC inspection database.

Tables:
  - inspections   : One row per inspected image
  - batch_reports : Aggregated summary per batch upload
"""

from datetime import datetime
from sqlalchemy import Column, Integer, String, Float, DateTime, ForeignKey, Text
from sqlalchemy.orm import relationship
from .database import Base


class Inspection(Base):
    """
    Stores the result of a single image inspection including
    prediction, confidence, model used, and paths to stored images.
    """

    __tablename__ = "inspections"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255), nullable=False, index=True)
    original_image_path = Column(String(512), nullable=True)
    heatmap_path = Column(String(512), nullable=True)

    prediction = Column(String(20), nullable=False)   # "defective" | "good"
    confidence = Column(Float, nullable=False)
    risk_level = Column(String(10), nullable=False)    # "high" | "medium" | "low"

    model_used = Column(String(20), nullable=False)    # "cnn" | "mobilenet"
    inference_time_ms = Column(Float, nullable=False)

    # Foreign key to batch report (nullable for single inspections)
    batch_id = Column(Integer, ForeignKey("batch_reports.id"), nullable=True, index=True)

    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    batch = relationship("BatchReport", back_populates="inspections")


class BatchReport(Base):
    """
    Aggregated report for a batch upload session.
    Linked to all Inspection records belonging to the batch.
    """

    __tablename__ = "batch_reports"

    id = Column(Integer, primary_key=True, index=True)
    batch_name = Column(String(255), nullable=False)
    total_images = Column(Integer, nullable=False, default=0)
    defective_count = Column(Integer, nullable=False, default=0)
    good_count = Column(Integer, nullable=False, default=0)
    avg_confidence = Column(Float, nullable=False, default=0.0)
    model_used = Column(String(20), nullable=False, default="mobilenet")
    created_at = Column(DateTime, default=datetime.utcnow, nullable=False)

    inspections = relationship("Inspection", back_populates="batch")
