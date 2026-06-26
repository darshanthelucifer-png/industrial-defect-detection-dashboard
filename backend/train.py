"""
Standalone training script for DefectVision models.

Usage:
    python train.py [--epochs 30] [--batch-size 32] [--model cnn|mobilenet|both]

Expects data organized as:
    data/
      train/
        defective/    ← casting defect images
        good/         ← good casting images
      test/
        defective/
        good/

On completion:
    - Saves best weights to models/cnn_model.h5 and models/mobilenet_model.h5
    - Exports TFLite models (default + int8) to models/
    - Writes model_comparison.json with metrics for both models
"""

import argparse
import json
import logging
import sys
import time
from pathlib import Path

import numpy as np

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(levelname)-8s | %(message)s",
    stream=sys.stdout,
)
logger = logging.getLogger(__name__)

BASE_DIR = Path(__file__).resolve().parent
DATA_DIR = BASE_DIR / "data"
MODELS_DIR = BASE_DIR / "models"
MODELS_DIR.mkdir(exist_ok=True)

IMG_SIZE = (224, 224)
BATCH_SIZE = 32
AUTOTUNE = None  # set after TF import


# ─── Data Pipeline ────────────────────────────────────────────────────────────

def build_dataset(
    split_dir: Path,
    batch_size: int,
    augment: bool = False,
    seed: int = 42,
) -> "tf.data.Dataset":
    """
    Build a tf.data.Dataset from a directory with class subdirectories.

    Args:
        split_dir: Path to train/ or test/ directory.
        batch_size: Batch size.
        augment: Apply data augmentation if True (training only).
        seed: Random seed for shuffling.

    Returns:
        Batched, prefetched tf.data.Dataset of (image, label) pairs.
        Labels: 1 = defective, 0 = good.
    """
    import tensorflow as tf

    global AUTOTUNE
    AUTOTUNE = tf.data.AUTOTUNE

    dataset = tf.keras.preprocessing.image_dataset_from_directory(
        str(split_dir),
        labels="inferred",
        label_mode="binary",
        class_names=["good", "defective"],  # good=0, defective=1
        image_size=IMG_SIZE,
        batch_size=batch_size,
        shuffle=augment,
        seed=seed,
    )

    def normalize(image, label):
        return tf.cast(image, tf.float32) / 255.0, label

    def augment_fn(image, label):
        image = tf.image.random_flip_left_right(image)
        image = tf.image.random_brightness(image, max_delta=0.1)
        image = tf.keras.layers.RandomRotation(0.04)(image)  # ±15°
        image = tf.keras.layers.RandomZoom(0.1)(image)
        return image, label

    ds = dataset.map(normalize, num_parallel_calls=AUTOTUNE)

    if augment:
        ds = ds.map(augment_fn, num_parallel_calls=AUTOTUNE)
        ds = ds.cache().shuffle(buffer_size=1000, seed=seed).prefetch(AUTOTUNE)
    else:
        ds = ds.cache().prefetch(AUTOTUNE)

    return ds


# ─── Custom CNN Training ──────────────────────────────────────────────────────

def train_cnn(train_ds, val_ds, epochs: int) -> tuple:
    """
    Train the custom CNN model.

    Returns:
        (model, history) where history is the Keras History object.
    """
    import tensorflow as tf
    from app.model import build_cnn_model

    logger.info("Building Custom CNN…")
    model = build_cnn_model()

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
        loss="binary_crossentropy",
        metrics=[
            "accuracy",
            tf.keras.metrics.AUC(name="auc"),
            tf.keras.metrics.Precision(name="precision"),
            tf.keras.metrics.Recall(name="recall"),
        ],
    )
    model.summary(print_fn=logger.info)

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_auc", patience=5, restore_best_weights=True, mode="max"
        ),
        tf.keras.callbacks.ModelCheckpoint(
            str(MODELS_DIR / "cnn_model.h5"),
            monitor="val_auc",
            save_best_only=True,
            mode="max",
            verbose=1,
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=3, min_lr=1e-7, verbose=1
        ),
    ]

    logger.info("Training Custom CNN for up to %d epochs…", epochs)
    history = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=epochs,
        callbacks=callbacks,
        verbose=1,
    )
    return model, history


# ─── MobileNetV2 Training ─────────────────────────────────────────────────────

def train_mobilenet(train_ds, val_ds) -> tuple:
    """
    Train MobileNetV2 with two-phase transfer learning.

    Phase 1: Train only the top classification layers (5 epochs).
    Phase 2: Unfreeze last 30 base layers, fine-tune with lr=1e-5 (15 epochs).

    Returns:
        (model, combined_history_dict)
    """
    import tensorflow as tf
    from app.model import build_mobilenet_model

    logger.info("Building MobileNetV2 transfer learning model…")
    model = build_mobilenet_model()

    # ── Phase 1: Top layers only ──────────────────────────────────────────────
    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-4),
        loss="binary_crossentropy",
        metrics=[
            "accuracy",
            tf.keras.metrics.AUC(name="auc"),
            tf.keras.metrics.Precision(name="precision"),
            tf.keras.metrics.Recall(name="recall"),
        ],
    )

    logger.info("Phase 1: Training top layers (5 epochs)…")
    history_p1 = model.fit(train_ds, validation_data=val_ds, epochs=5, verbose=1)

    # ── Phase 2: Fine-tuning ──────────────────────────────────────────────────
    base_model = model.layers[2]  # MobileNetV2 base inside the model
    base_model.trainable = True
    # Freeze all but the last 30 layers
    for layer in base_model.layers[:-30]:
        layer.trainable = False

    model.compile(
        optimizer=tf.keras.optimizers.Adam(learning_rate=1e-5),
        loss="binary_crossentropy",
        metrics=[
            "accuracy",
            tf.keras.metrics.AUC(name="auc"),
            tf.keras.metrics.Precision(name="precision"),
            tf.keras.metrics.Recall(name="recall"),
        ],
    )

    callbacks = [
        tf.keras.callbacks.EarlyStopping(
            monitor="val_auc", patience=5, restore_best_weights=True, mode="max"
        ),
        tf.keras.callbacks.ModelCheckpoint(
            str(MODELS_DIR / "mobilenet_model.h5"),
            monitor="val_auc",
            save_best_only=True,
            mode="max",
            verbose=1,
        ),
        tf.keras.callbacks.ReduceLROnPlateau(
            monitor="val_loss", factor=0.5, patience=3, min_lr=1e-8, verbose=1
        ),
    ]

    logger.info("Phase 2: Fine-tuning last 30 layers (up to 15 epochs)…")
    history_p2 = model.fit(
        train_ds,
        validation_data=val_ds,
        epochs=15,
        callbacks=callbacks,
        verbose=1,
    )

    return model, history_p2


# ─── Evaluation ───────────────────────────────────────────────────────────────

def evaluate_model(model, test_ds, model_key: str, model_path: Path) -> dict:
    """
    Evaluate model on the test set and compute all metrics.

    Returns dict with accuracy, auc, f1, precision, recall, inference_ms,
    size_mb, and confusion matrix values.
    """
    import tensorflow as tf
    from sklearn.metrics import confusion_matrix, f1_score

    logger.info("Evaluating %s on test set…", model_key)
    results = model.evaluate(test_ds, verbose=1)
    metric_names = [m.name for m in model.metrics]
    eval_dict = dict(zip(metric_names, results))

    # Collect predictions for confusion matrix + F1
    y_true, y_pred = [], []
    start = time.perf_counter()
    for images, labels in test_ds:
        preds = model.predict(images, verbose=0)
        y_pred.extend((preds[:, 0] >= 0.5).astype(int).tolist())
        y_true.extend(labels.numpy().astype(int).tolist())
    elapsed_ms = (time.perf_counter() - start) * 1000

    inference_ms = round(elapsed_ms / max(len(y_true), 1), 2)

    cm = confusion_matrix(y_true, y_pred)
    tn, fp, fn, tp = cm.ravel()
    f1 = round(f1_score(y_true, y_pred), 4)
    size_mb = round(model_path.stat().st_size / 1e6, 2) if model_path.exists() else 0.0

    return {
        "accuracy": round(float(eval_dict.get("accuracy", 0)), 4),
        "auc": round(float(eval_dict.get("auc", 0)), 4),
        "f1": f1,
        "precision": round(float(eval_dict.get("precision", 0)), 4),
        "recall": round(float(eval_dict.get("recall", 0)), 4),
        "inference_ms": inference_ms,
        "size_mb": size_mb,
        "confusion_matrix": [[int(tp), int(fp)], [int(fn), int(tn)]],
    }


# ─── TFLite Export ───────────────────────────────────────────────────────────

def export_tflite_models(model, name: str) -> dict:
    """
    Export the given model to both default and int8 TFLite formats.

    Returns:
        Dict with size_mb values for .h5, .tflite, and .tflite int8.
    """
    from app.model import export_tflite

    h5_path = MODELS_DIR / f"{name}_model.h5"
    tflite_path = MODELS_DIR / "model.tflite"
    int8_path = MODELS_DIR / "model_int8.tflite"

    logger.info("Exporting TFLite (default quantization)…")
    export_tflite(model, tflite_path, quantize_int8=False)

    logger.info("Exporting TFLite (int8 quantization)…")
    export_tflite(model, int8_path, quantize_int8=True)

    h5_mb = round(h5_path.stat().st_size / 1e6, 2) if h5_path.exists() else 0.0
    tflite_mb = round(tflite_path.stat().st_size / 1e6, 2)
    int8_mb = round(int8_path.stat().st_size / 1e6, 2)

    logger.info(
        "Size comparison — .h5: %.1f MB | .tflite: %.1f MB | int8: %.1f MB",
        h5_mb, tflite_mb, int8_mb,
    )
    return {"h5_mb": h5_mb, "tflite_mb": tflite_mb, "tflite_int8_mb": int8_mb}


# ─── Main ────────────────────────────────────────────────────────────────────

def main():
    parser = argparse.ArgumentParser(description="Train DefectVision models")
    parser.add_argument("--epochs", type=int, default=30)
    parser.add_argument("--batch-size", type=int, default=32)
    parser.add_argument(
        "--model",
        choices=["cnn", "mobilenet", "both"],
        default="both",
        help="Which model(s) to train",
    )
    args = parser.parse_args()

    train_dir = DATA_DIR / "train"
    test_dir = DATA_DIR / "test"

    if not train_dir.exists():
        logger.error(
            "Training data not found at %s.\n"
            "Please download the Casting Product dataset from Kaggle and organise it as:\n"
            "  data/train/defective/  (def_front images)\n"
            "  data/train/good/       (ok_front images)\n"
            "  data/test/defective/\n"
            "  data/test/good/",
            train_dir,
        )
        sys.exit(1)

    logger.info("Loading datasets…")
    train_ds = build_dataset(train_dir, args.batch_size, augment=True)
    test_ds = build_dataset(test_dir, args.batch_size, augment=False)

    comparison = {"models": [], "tflite_sizes": {}, "confusion_matrix": {}}
    best_model = None
    best_model_name = "mobilenet"

    if args.model in ("cnn", "both"):
        cnn_model, _ = train_cnn(train_ds, test_ds, args.epochs)
        cnn_metrics = evaluate_model(cnn_model, test_ds, "cnn", MODELS_DIR / "cnn_model.h5")
        comparison["models"].append({
            "name": "Custom CNN", "key": "cnn", "status": "active", **cnn_metrics,
        })
        comparison["confusion_matrix"]["cnn"] = cnn_metrics.pop("confusion_matrix")
        best_model = cnn_model

    if args.model in ("mobilenet", "both"):
        mn_model, _ = train_mobilenet(train_ds, test_ds)
        mn_metrics = evaluate_model(mn_model, test_ds, "mobilenet", MODELS_DIR / "mobilenet_model.h5")
        comparison["models"].append({
            "name": "MobileNetV2", "key": "mobilenet", "status": "active", **mn_metrics,
        })
        comparison["confusion_matrix"]["mobilenet"] = mn_metrics.pop("confusion_matrix")
        best_model = mn_model  # MobileNetV2 is typically best, export its TFLite

    # Export TFLite from best model
    if best_model is not None:
        tflite_sizes = export_tflite_models(best_model, best_model_name)
        comparison["tflite_sizes"] = tflite_sizes

    # Save comparison JSON
    with open(MODELS_DIR / "model_comparison.json", "w") as f:
        json.dump(comparison, f, indent=2)
    logger.info("Model comparison saved to %s", MODELS_DIR / "model_comparison.json")
    logger.info("Training complete!")


if __name__ == "__main__":
    main()
