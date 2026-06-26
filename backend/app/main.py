"""
FastAPI application entry point.

Features:
  - Lifespan event for model loading at startup
  - CORS configured for local development + production
  - Health check endpoint
  - All routers registered under /api prefix
"""

import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pathlib import Path

from .database import engine, Base
from .model import load_models
from .routers import inspect, analytics, model_info

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(name)s — %(message)s",
)
logger = logging.getLogger(__name__)


@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Application lifespan manager.
    On startup: create DB tables + load ML models into memory.
    On shutdown: nothing to clean up (models are in-process).
    """
    logger.info("Starting DefectVision API…")

    # Create all DB tables (idempotent)
    Base.metadata.create_all(bind=engine)
    logger.info("Database tables ensured")

    # Load models (blocking — intentional, prevents serving before models ready)
    load_models()

    logger.info("API ready to serve requests")
    yield
    logger.info("DefectVision API shutting down")


app = FastAPI(
    title="DefectVision — Industrial QC API",
    description=(
        "Computer vision API for casting product defect detection. "
        "Supports single and batch image inspection with Grad-CAM explanations."
    ),
    version="1.0.0",
    lifespan=lifespan,
    docs_url="/docs",
    redoc_url="/redoc",
)

# ─── CORS ─────────────────────────────────────────────────────────────────────

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",   # Vite dev server
        "http://localhost:3000",
        "http://127.0.0.1:5173",
        "*",                       # Open for demo — restrict in production
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ─── Routers ─────────────────────────────────────────────────────────────────

app.include_router(inspect.router)
app.include_router(analytics.router)
app.include_router(model_info.router)

# ─── Static file serving for uploads + outputs ────────────────────────────────

BASE_DIR = Path(__file__).resolve().parent.parent
UPLOADS_DIR = BASE_DIR / "uploads"
OUTPUTS_DIR = BASE_DIR / "outputs"
UPLOADS_DIR.mkdir(exist_ok=True)
OUTPUTS_DIR.mkdir(exist_ok=True)

app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")
app.mount("/outputs", StaticFiles(directory=str(OUTPUTS_DIR)), name="outputs")


# ─── Health check ─────────────────────────────────────────────────────────────

@app.get("/health", tags=["system"])
def health_check():
    """Returns OK when the API is running and models are loaded."""
    from .model import get_registry
    reg = get_registry()
    return {
        "status": "ok",
        "models_loaded": {
            "cnn": reg.cnn is not None,
            "mobilenet": reg.mobilenet is not None,
        },
    }
