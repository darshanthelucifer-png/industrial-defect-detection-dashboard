"""
Analytics router.

Endpoints:
  GET /api/analytics/overview  — dashboard KPIs + trend + histogram
  GET /api/inspections         — paginated, filterable inspection history
  GET /api/inspections/{id}    — full inspection record with base64 images
"""

import base64
from datetime import datetime, timedelta
from pathlib import Path
from typing import Optional

from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy import func, cast, Date
from sqlalchemy.orm import Session

from ..database import get_db
from ..models_db import Inspection
from ..schemas import (
    OverviewResponse,
    TrendPoint,
    ConfidenceBucket,
    InspectionRecord,
    PaginatedInspections,
)

router = APIRouter(tags=["analytics"])


# ─── Overview ────────────────────────────────────────────────────────────────

@router.get("/api/analytics/overview", response_model=OverviewResponse)
def get_overview(db: Session = Depends(get_db)):
    """
    Return dashboard overview statistics:
      - Total inspections, defect rates (today / week), average confidence
      - Pass/fail counts (today and all-time)
      - 14-day defect rate trend
      - Confidence score histogram (5 buckets)
      - 10 most recent inspections
    """
    now = datetime.utcnow()
    today_start = now.replace(hour=0, minute=0, second=0, microsecond=0)
    week_start = now - timedelta(days=7)

    total = db.query(func.count(Inspection.id)).scalar() or 0

    # Today's counts
    today_q = db.query(Inspection).filter(Inspection.created_at >= today_start)
    today_all = today_q.count()
    today_def = today_q.filter(Inspection.prediction == "defective").count()
    defect_rate_today = round((today_def / today_all * 100) if today_all else 0.0, 1)
    pass_count = today_all - today_def
    fail_count = today_def

    # Week defect rate
    week_q = db.query(Inspection).filter(Inspection.created_at >= week_start)
    week_all = week_q.count()
    week_def = week_q.filter(Inspection.prediction == "defective").count()
    defect_rate_week = round((week_def / week_all * 100) if week_all else 0.0, 1)

    # Avg confidence
    avg_conf = db.query(func.avg(Inspection.confidence)).scalar() or 0.0
    avg_conf = round(float(avg_conf), 4)

    # All-time pass/fail
    pass_total = db.query(func.count(Inspection.id)).filter(
        Inspection.prediction == "good"
    ).scalar() or 0
    fail_total = total - pass_total

    # 14-day trend — one data point per day
    trend: list[TrendPoint] = []
    for i in range(13, -1, -1):
        day_start = (now - timedelta(days=i)).replace(
            hour=0, minute=0, second=0, microsecond=0
        )
        day_end = day_start + timedelta(days=1)
        day_q = db.query(Inspection).filter(
            Inspection.created_at >= day_start,
            Inspection.created_at < day_end,
        )
        day_total = day_q.count()
        day_def = day_q.filter(Inspection.prediction == "defective").count()
        trend.append(
            TrendPoint(
                date=day_start.strftime("%b %d"),
                defect_rate=round((day_def / day_total * 100) if day_total else 0.0, 1),
                total=day_total,
            )
        )

    # Confidence histogram — 5 buckets: [50-60), [60-70), [70-80), [80-90), [90-100]
    bucket_labels = ["50–60%", "60–70%", "70–80%", "80–90%", "90–100%"]
    bucket_ranges = [(0.50, 0.60), (0.60, 0.70), (0.70, 0.80), (0.80, 0.90), (0.90, 1.01)]
    buckets = []
    for label, (lo, hi) in zip(bucket_labels, bucket_ranges):
        count = db.query(func.count(Inspection.id)).filter(
            Inspection.confidence >= lo,
            Inspection.confidence < hi,
        ).scalar() or 0
        buckets.append(ConfidenceBucket(bucket=label, count=count))

    # 10 most recent
    recent_rows = (
        db.query(Inspection)
        .order_by(Inspection.created_at.desc())
        .limit(10)
        .all()
    )
    recent = [_row_to_record(r, include_images=False) for r in recent_rows]

    return OverviewResponse(
        total_inspections=total,
        defect_rate_today=defect_rate_today,
        defect_rate_week=defect_rate_week,
        avg_confidence=avg_conf,
        pass_count=pass_count,
        fail_count=fail_count,
        pass_total=pass_total,
        fail_total=fail_total,
        trend=trend,
        defect_by_confidence=buckets,
        recent=recent,
    )


# ─── Inspection History ───────────────────────────────────────────────────────

@router.get("/api/inspections", response_model=PaginatedInspections)
def list_inspections(
    page: int = Query(1, ge=1),
    limit: int = Query(20, ge=1, le=100),
    filter: Optional[str] = Query(None, description='"defective" | "good" | null'),
    model: Optional[str] = Query(None, description='"cnn" | "mobilenet" | null'),
    search: Optional[str] = Query(None),
    sort: str = Query("created_at"),
    db: Session = Depends(get_db),
):
    """
    Paginated inspection history with optional filtering and search.
    """
    q = db.query(Inspection)

    if filter in ("defective", "good"):
        q = q.filter(Inspection.prediction == filter)
    if model in ("cnn", "mobilenet"):
        q = q.filter(Inspection.model_used == model)
    if search:
        q = q.filter(Inspection.filename.ilike(f"%{search}%"))

    total = q.count()
    rows = (
        q.order_by(Inspection.created_at.desc())
        .offset((page - 1) * limit)
        .limit(limit)
        .all()
    )

    return PaginatedInspections(
        items=[_row_to_record(r, include_images=False) for r in rows],
        total=total,
        page=page,
        limit=limit,
    )


@router.get("/api/inspections/{inspection_id}", response_model=InspectionRecord)
def get_inspection(inspection_id: int, db: Session = Depends(get_db)):
    """Return the full inspection record including base64-encoded images."""
    row = db.query(Inspection).filter(Inspection.id == inspection_id).first()
    if not row:
        raise HTTPException(status_code=404, detail="Inspection not found")
    return _row_to_record(row, include_images=True)


# ─── Helpers ─────────────────────────────────────────────────────────────────

def _load_image_b64(path: Optional[str]) -> Optional[str]:
    """Read a file from disk and return its base64 encoding, or None."""
    if not path:
        return None
    p = Path(path)
    if not p.exists():
        return None
    return base64.b64encode(p.read_bytes()).decode("utf-8")


def _row_to_record(row: Inspection, include_images: bool) -> InspectionRecord:
    """Convert an ORM Inspection row to an InspectionRecord schema."""
    thumbnail = None
    gradcam_overlay = None

    if include_images:
        thumbnail = _load_image_b64(row.original_image_path)
        gradcam_overlay = _load_image_b64(row.heatmap_path)

    return InspectionRecord(
        id=row.id,
        filename=row.filename,
        prediction=row.prediction,
        confidence=row.confidence,
        risk_level=row.risk_level,
        model_used=row.model_used,
        inference_time_ms=row.inference_time_ms,
        batch_id=row.batch_id,
        created_at=row.created_at,
        thumbnail=thumbnail,
        gradcam_overlay=gradcam_overlay,
    )
