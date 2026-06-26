"""
Pydantic v2 schemas for request/response serialisation.
Keeps API contracts explicit and validated at the boundary.
"""

from datetime import datetime
from typing import Optional, List
from pydantic import BaseModel, Field


# ─── Heatmap Hotspot ─────────────────────────────────────────────────────────

class HeatmapRegion(BaseModel):
    x: int = Field(..., description="X coordinate in 224×224 pixel space")
    y: int = Field(..., description="Y coordinate in 224×224 pixel space")
    intensity: float = Field(..., ge=0.0, le=1.0, description="Normalised activation intensity")


# ─── Single Inspection ────────────────────────────────────────────────────────

class InspectionResult(BaseModel):
    inspection_id: int
    prediction: str = Field(..., description='"defective" or "good"')
    confidence: float = Field(..., ge=0.0, le=1.0)
    risk_level: str = Field(..., description='"high", "medium", or "low"')
    gradcam_overlay: str = Field(..., description="Base64-encoded PNG of the Grad-CAM overlay")
    heatmap_regions: List[HeatmapRegion] = Field(default_factory=list)
    inference_time_ms: float
    model_used: str


# ─── Batch Inspection ────────────────────────────────────────────────────────

class BatchImageResult(BaseModel):
    filename: str
    prediction: str
    confidence: float
    gradcam_overlay: str


class BatchResult(BaseModel):
    batch_id: int
    total: int
    defective: int
    good: int
    defect_rate: float
    results: List[BatchImageResult]
    report_url: str


# ─── Analytics ───────────────────────────────────────────────────────────────

class TrendPoint(BaseModel):
    date: str
    defect_rate: float
    total: int


class ConfidenceBucket(BaseModel):
    bucket: str
    count: int


class OverviewResponse(BaseModel):
    total_inspections: int
    defect_rate_today: float
    defect_rate_week: float
    avg_confidence: float
    pass_count: int
    fail_count: int
    pass_total: int
    fail_total: int
    trend: List[TrendPoint]
    defect_by_confidence: List[ConfidenceBucket]
    recent: List["InspectionRecord"]


# ─── Inspection Record ────────────────────────────────────────────────────────

class InspectionRecord(BaseModel):
    id: int
    filename: str
    prediction: str
    confidence: float
    risk_level: Optional[str] = None
    model_used: str
    inference_time_ms: float
    batch_id: Optional[int] = None
    created_at: datetime
    thumbnail: Optional[str] = None        # base64 for list views
    gradcam_overlay: Optional[str] = None  # base64 for detail view

    model_config = {"from_attributes": True}


class PaginatedInspections(BaseModel):
    items: List[InspectionRecord]
    total: int
    page: int
    limit: int


# ─── Model Info ───────────────────────────────────────────────────────────────

class ModelMetrics(BaseModel):
    name: str
    key: str
    accuracy: float
    auc: float
    f1: float
    precision: float
    recall: float
    inference_ms: float
    size_mb: float
    status: str


class TFLiteSizes(BaseModel):
    h5_mb: float
    tflite_mb: float
    tflite_int8_mb: float


class ModelInfoResponse(BaseModel):
    models: List[ModelMetrics]
    tflite_sizes: TFLiteSizes
    confusion_matrix: dict
    roc_curve: dict
