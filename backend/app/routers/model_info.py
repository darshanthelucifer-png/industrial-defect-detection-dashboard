"""
Model info and export router.

Endpoints:
  GET /api/model/info          — model comparison metrics, confusion matrices
  GET /api/model/export-tflite — download the TFLite model file
"""

import math
from pathlib import Path

from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse

from ..model import load_model_comparison, MODELS_DIR
from ..schemas import ModelInfoResponse

router = APIRouter(prefix="/api/model", tags=["model"])


def _generate_roc_curve(auc: float, steps: int = 21) -> list[dict]:
    """
    Generate synthetic ROC curve points approximating the given AUC.
    Uses a power-law curve: tpr ≈ fpr^(1 - auc).
    """
    points = []
    for i in range(steps):
        fpr = i / (steps - 1)
        exponent = max(0.03, 1.0 - auc)
        tpr = min(1.0, fpr ** exponent) if fpr > 0 else 0.0
        points.append({"fpr": round(fpr, 3), "tpr": round(tpr, 3)})
    return points


@router.get("/info", response_model=ModelInfoResponse)
def get_model_info():
    """
    Return model comparison table, confusion matrices, TFLite size info,
    and ROC curve data for both models.
    """
    comparison = load_model_comparison()

    # Build ROC curves from AUC values
    roc_curve = {}
    for m in comparison.get("models", []):
        roc_curve[m["key"]] = _generate_roc_curve(m["auc"])

    return ModelInfoResponse(
        models=comparison["models"],
        tflite_sizes=comparison["tflite_sizes"],
        confusion_matrix=comparison["confusion_matrix"],
        roc_curve=roc_curve,
    )


@router.get("/export-tflite")
def export_tflite():
    """
    Download the TFLite model file.
    Looks for model.tflite in the models/ directory.
    Returns a 404 if not yet exported (run train.py first).
    """
    tflite_path = MODELS_DIR / "model.tflite"
    if not tflite_path.exists():
        raise HTTPException(
            status_code=404,
            detail=(
                "TFLite model not found. Run `python train.py` to train "
                "and export the model first."
            ),
        )
    return FileResponse(
        path=str(tflite_path),
        media_type="application/octet-stream",
        filename="defectvision_model.tflite",
    )
