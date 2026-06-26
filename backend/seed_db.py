"""
Database seeding script.

Inserts 200 realistic fake inspection records into the SQLite database.
Run after the database tables have been created (i.e., after starting the
server at least once, or after running `python -c "from app.main import app"`).

Usage:
    cd backend
    python seed_db.py
"""

import random
import sys
from datetime import datetime, timedelta
from pathlib import Path

# Ensure the backend package is importable
sys.path.insert(0, str(Path(__file__).resolve().parent))

from app.database import SessionLocal, engine, Base
from app.models_db import Inspection, BatchReport

random.seed(42)

FILENAMES = [
    "casting_part_001.jpg", "casting_part_002.jpg", "casting_part_003.jpg",
    "casting_part_004.jpg", "casting_part_005.jpg", "pump_impeller_A.jpg",
    "pump_impeller_B.jpg", "valve_body_12.jpg", "rotor_disc_09.jpg",
    "housing_cast_07.jpg", "flange_L_34.jpg", "bracket_unit_55.jpg",
    "gear_blank_22.jpg", "bearing_race_11.jpg", "manifold_cast_88.jpg",
    "turbine_blade_44.jpg", "cylinder_head_03.jpg", "crankshaft_06.jpg",
    "diff_housing_29.jpg", "oil_pump_body.jpg",
]

MODELS = ["cnn", "mobilenet"]


def random_datetime(days_back: int = 14) -> datetime:
    """Return a random datetime within the past N days."""
    delta = timedelta(
        days=random.uniform(0, days_back),
        hours=random.uniform(0, 24),
        minutes=random.uniform(0, 60),
    )
    return datetime.utcnow() - delta


def compute_risk(confidence: float, prediction: str) -> str:
    """Mirror the backend risk computation for seeded data."""
    if prediction == "defective":
        if confidence >= 0.90:
            return "high"
        elif confidence >= 0.75:
            return "medium"
        return "low"
    else:
        if confidence >= 0.85:
            return "low"
        elif confidence >= 0.70:
            return "medium"
        return "high"


def seed(count: int = 200) -> None:
    """Seed the database with `count` realistic inspection records."""
    # Ensure tables exist
    Base.metadata.create_all(bind=engine)

    db = SessionLocal()

    # Check if already seeded to avoid duplicates
    existing = db.query(Inspection).count()
    if existing >= count:
        print(f"Database already has {existing} records — skipping seed.")
        db.close()
        return

    print(f"Seeding {count} inspection records…")

    # Create a few batch reports first
    batches = []
    for i in range(1, 8):
        b = BatchReport(
            batch_name=f"batch_2024010{i}_morning",
            total_images=random.randint(10, 30),
            defective_count=0,
            good_count=0,
            avg_confidence=0.0,
            model_used=random.choice(MODELS),
            created_at=random_datetime(days_back=14),
        )
        db.add(b)
        db.flush()
        batches.append(b)

    records_added = 0
    for i in range(count):
        is_defective = random.random() < 0.35
        prediction = "defective" if is_defective else "good"

        confidence = (
            round(random.uniform(0.63, 0.99), 4)
            if is_defective
            else round(random.uniform(0.74, 0.99), 4)
        )

        model_used = random.choice(MODELS)
        inference_ms = round(random.uniform(12.0, 48.0), 2)
        created = random_datetime(days_back=14)

        # Assign ~30% of records to a batch
        batch = random.choice(batches) if random.random() < 0.3 else None

        record = Inspection(
            filename=random.choice(FILENAMES),
            original_image_path=None,
            heatmap_path=None,
            prediction=prediction,
            confidence=confidence,
            risk_level=compute_risk(confidence, prediction),
            model_used=model_used,
            inference_time_ms=inference_ms,
            batch_id=batch.id if batch else None,
            created_at=created,
        )
        db.add(record)
        records_added += 1

    # Update batch report counters
    for batch in batches:
        batch_inspections = db.query(Inspection).filter(
            Inspection.batch_id == batch.id
        ).all()
        batch.total_images = len(batch_inspections)
        batch.defective_count = sum(
            1 for r in batch_inspections if r.prediction == "defective"
        )
        batch.good_count = batch.total_images - batch.defective_count
        if batch_inspections:
            batch.avg_confidence = round(
                sum(r.confidence for r in batch_inspections) / batch.total_images, 4
            )

    db.commit()
    db.close()

    print(f"Seeded {records_added} inspections and {len(batches)} batch reports.")


if __name__ == "__main__":
    seed(200)
