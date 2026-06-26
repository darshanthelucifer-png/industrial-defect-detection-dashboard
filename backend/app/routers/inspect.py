"""
Inspection router.

Endpoints:
  POST /api/inspect/single  — single image defect detection + Grad-CAM
  POST /api/inspect/batch   — batch processing of multiple images
"""

import io
import time
from datetime import datetime
from pathlib import Path
from typing import List

import cv2
import numpy as np
from fastapi import APIRouter, Depends, File, Form, UploadFile, HTTPException
from sqlalchemy.orm import Session

from ..database import get_db
from ..model import get_registry, get_last_conv_layer
from ..models_db import Inspection, BatchReport
from ..schemas import InspectionResult, BatchResult, BatchImageResult, HeatmapRegion
from ..utils import (
    load_and_preprocess,
    generate_gradcam,
    overlay_gradcam,
    extract_hotspots,
    compute_risk_level,
    image_to_base64,
    save_image_to_disk,
    save_array_as_png,
)

router = APIRouter(prefix="/api/inspect", tags=["inspect"])

BASE_DIR = Path(__file__).resolve().parent.parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
OUTPUTS_DIR = BASE_DIR / "outputs"
UPLOADS_DIR.mkdir(exist_ok=True)
OUTPUTS_DIR.mkdir(exist_ok=True)


def _run_single_inspection(
    image_bytes: bytes,
    filename: str,
    model_key: str,
    db: Session,
    batch_id: int | None = None,
) -> dict:
    """
    Core inspection pipeline: preprocess → predict → Grad-CAM → save → DB.

    Args:
        image_bytes: Raw bytes of the uploaded image.
        filename: Original filename for storage.
        model_key: "cnn" or "mobilenet".
        db: SQLAlchemy session.
        batch_id: Optional foreign key to a BatchReport row.

    Returns:
        Dict matching the InspectionResult schema.
    """
    registry = get_registry()
    model = registry.cnn if model_key == "cnn" else registry.mobilenet
    if model is None:
        raise HTTPException(status_code=503, detail=f"Model '{model_key}' is not loaded")

    # 1. Preprocess
    image_array = load_and_preprocess(image_bytes)

    # 2. Inference
    start = time.perf_counter()
    import tensorflow as tf
    raw_output = float(model.predict(image_array, verbose=0)[0][0])
    inference_ms = round((time.perf_counter() - start) * 1000, 2)

    if raw_output >= 0.5:
        prediction = "defective"
        confidence = round(raw_output, 4)
    else:
        prediction = "good"
        confidence = round(1.0 - raw_output, 4)

    risk_level = compute_risk_level(confidence, prediction)

    # 3. Grad-CAM
    last_conv = get_last_conv_layer(model_key)
    try:
        heatmap = generate_gradcam(model, image_array, last_conv, pred_index=0)
        hotspots = extract_hotspots(heatmap, top_n=3)

        # Prepare original image in BGR for overlay
        from PIL import Image
        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB").resize((224, 224))
        original_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
        overlay_bgr = overlay_gradcam(original_bgr, heatmap, alpha=0.4)
        overlay_rgb = cv2.cvtColor(overlay_bgr, cv2.COLOR_BGR2RGB)
        gradcam_b64 = image_to_base64(overlay_rgb)
    except Exception as exc:
        # Grad-CAM failure is non-fatal — return a blank heatmap
        import base64
        gradcam_b64 = base64.b64encode(image_bytes).decode()
        hotspots = []

    # 4. Save files
    ts = datetime.utcnow().strftime("%Y%m%d_%H%M%S_%f")
    orig_path = UPLOADS_DIR / f"{ts}_{filename}"
    heat_path = OUTPUTS_DIR / f"{ts}_heatmap_{filename.rsplit('.', 1)[0]}.png"

    save_image_to_disk(image_bytes, orig_path)
    # heatmap overlay already saved via array if we have it
    if hotspots:
        save_array_as_png(overlay_rgb, heat_path)

    # 5. Persist to DB
    record = Inspection(
        filename=filename,
        original_image_path=str(orig_path),
        heatmap_path=str(heat_path) if hotspots else None,
        prediction=prediction,
        confidence=confidence,
        risk_level=risk_level,
        model_used=model_key,
        inference_time_ms=inference_ms,
        batch_id=batch_id,
        created_at=datetime.utcnow(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)

    return {
        "inspection_id": record.id,
        "prediction": prediction,
        "confidence": confidence,
        "risk_level": risk_level,
        "gradcam_overlay": gradcam_b64,
        "heatmap_regions": hotspots,
        "inference_time_ms": inference_ms,
        "model_used": model_key,
    }


# ─── Single Inspection Endpoint ───────────────────────────────────────────────

@router.post("/single", response_model=InspectionResult)
async def inspect_single(
    file: UploadFile = File(..., description="Image file to inspect"),
    model_choice: str = Form("mobilenet", description='"cnn" or "mobilenet"'),
    db: Session = Depends(get_db),
):
    """
    Inspect a single part image for defects.

    Returns prediction, confidence, risk level, Grad-CAM overlay (base64),
    top-3 hotspot coordinates, and inference time.
    """
    if model_choice not in ("cnn", "mobilenet"):
        raise HTTPException(status_code=400, detail="model_choice must be 'cnn' or 'mobilenet'")

    contents = await file.read()
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty")

    result = _run_single_inspection(
        image_bytes=contents,
        filename=file.filename or "upload.jpg",
        model_key=model_choice,
        db=db,
    )
    return result


# ─── Batch Inspection Endpoint ────────────────────────────────────────────────

@router.post("/batch", response_model=BatchResult)
async def inspect_batch(
    files: List[UploadFile] = File(..., description="Multiple image files"),
    model_choice: str = Form("mobilenet", description='"cnn" or "mobilenet"'),
    db: Session = Depends(get_db),
):
    """
    Inspect a batch of part images and return aggregated results.

    Creates a BatchReport row and links each Inspection to it.
    """
    if model_choice not in ("cnn", "mobilenet"):
        raise HTTPException(status_code=400, detail="model_choice must be 'cnn' or 'mobilenet'")
    if len(files) == 0:
        raise HTTPException(status_code=400, detail="No files provided")
    if len(files) > 50:
        raise HTTPException(status_code=400, detail="Maximum 50 files per batch")

    # Create BatchReport placeholder
    ts_name = datetime.utcnow().strftime("batch_%Y%m%d_%H%M%S")
    batch_report = BatchReport(
        batch_name=ts_name,
        total_images=len(files),
        defective_count=0,
        good_count=0,
        avg_confidence=0.0,
        model_used=model_choice,
        created_at=datetime.utcnow(),
    )
    db.add(batch_report)
    db.commit()
    db.refresh(batch_report)

    results = []
    total_confidence = 0.0

    for upload in files:
        contents = await upload.read()
        if len(contents) == 0:
            continue
        try:
            res = _run_single_inspection(
                image_bytes=contents,
                filename=upload.filename or "upload.jpg",
                model_key=model_choice,
                db=db,
                batch_id=batch_report.id,
            )
            results.append(
                BatchImageResult(
                    filename=upload.filename or "upload.jpg",
                    prediction=res["prediction"],
                    confidence=res["confidence"],
                    gradcam_overlay=res["gradcam_overlay"],
                )
            )
            total_confidence += res["confidence"]
        except Exception:
            continue  # Skip failed images rather than aborting entire batch

    defective_count = sum(1 for r in results if r.prediction == "defective")
    good_count = len(results) - defective_count
    avg_conf = round(total_confidence / max(len(results), 1), 4)

    # Update batch report with final counts
    batch_report.defective_count = defective_count
    batch_report.good_count = good_count
    batch_report.avg_confidence = avg_conf
    db.commit()

    return BatchResult(
        batch_id=batch_report.id,
        total=len(results),
        defective=defective_count,
        good=good_count,
        defect_rate=round(defective_count / max(len(results), 1) * 100, 1),
        results=results,
        report_url=f"/api/batch/{batch_report.id}",
    )
