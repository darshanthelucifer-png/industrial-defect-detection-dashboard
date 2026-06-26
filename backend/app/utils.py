"""
Utility functions for image preprocessing, Grad-CAM overlay generation,
risk level computation, and base64 encoding helpers.
"""

import base64
import io
import time
from pathlib import Path
from typing import Tuple, List

import cv2
import numpy as np
from PIL import Image


# ─── Constants ────────────────────────────────────────────────────────────────

IMG_SIZE = (224, 224)


# ─── Image Preprocessing ──────────────────────────────────────────────────────

def load_and_preprocess(image_bytes: bytes) -> np.ndarray:
    """
    Load raw image bytes, resize to 224×224, and normalise pixel values to [0, 1].

    Args:
        image_bytes: Raw bytes from an uploaded file.

    Returns:
        Float32 numpy array of shape (1, 224, 224, 3) ready for model inference.
    """
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    img = img.resize(IMG_SIZE, Image.BILINEAR)
    arr = np.array(img, dtype=np.float32) / 255.0
    return np.expand_dims(arr, axis=0)  # shape: (1, 224, 224, 3)


def image_to_base64(image_array: np.ndarray) -> str:
    """
    Convert a uint8 numpy image array (H, W, 3) to a base64 PNG string.

    Args:
        image_array: HxWx3 uint8 array.

    Returns:
        Base64-encoded PNG string (no data URI prefix).
    """
    img = Image.fromarray(image_array.astype(np.uint8))
    buf = io.BytesIO()
    img.save(buf, format="PNG")
    return base64.b64encode(buf.getvalue()).decode("utf-8")


def pil_to_base64(img: Image.Image, fmt: str = "PNG") -> str:
    """Encode a PIL Image to base64."""
    buf = io.BytesIO()
    img.save(buf, format=fmt)
    return base64.b64encode(buf.getvalue()).decode("utf-8")


# ─── Grad-CAM ────────────────────────────────────────────────────────────────

def generate_gradcam(
    model,
    image_array: np.ndarray,
    last_conv_layer_name: str,
    pred_index: int = 0,
) -> np.ndarray:
    """
    Compute Grad-CAM heatmap for binary classification.

    Algorithm:
      1. Build a sub-model that outputs (conv_outputs, predictions).
      2. Use GradientTape to compute d(predictions) / d(conv_outputs).
      3. Pool gradients across spatial dims → channel importance weights.
      4. Weight activation maps by importance, sum, apply ReLU.
      5. Normalise to [0, 1] and resize to 224×224.

    Args:
        model: Loaded Keras model.
        image_array: Preprocessed image (1, 224, 224, 3).
        last_conv_layer_name: Name of the target conv layer.
        pred_index: Class index (0 for binary sigmoid).

    Returns:
        Numpy array (224, 224) with heatmap values in [0, 1].
    """
    import tensorflow as tf

    grad_model = tf.keras.models.Model(
        inputs=model.inputs,
        outputs=[model.get_layer(last_conv_layer_name).output, model.output],
    )

    with tf.GradientTape() as tape:
        conv_outputs, predictions = grad_model(image_array)
        loss = predictions[:, pred_index]

    grads = tape.gradient(loss, conv_outputs)  # (1, h, w, c)

    # Global average pooling of gradients → (c,)
    pooled_grads = tf.reduce_mean(grads, axis=(0, 1, 2))

    conv_outputs = conv_outputs[0]  # (h, w, c)
    heatmap = conv_outputs @ pooled_grads[..., tf.newaxis]  # (h, w, 1)
    heatmap = tf.squeeze(heatmap)

    # ReLU and normalise
    heatmap = tf.nn.relu(heatmap).numpy()
    if heatmap.max() > 0:
        heatmap = heatmap / heatmap.max()

    # Resize to 224×224
    heatmap_resized = cv2.resize(
        heatmap.astype(np.float32), IMG_SIZE, interpolation=cv2.INTER_LINEAR
    )
    return heatmap_resized  # (224, 224), values in [0, 1]


def overlay_gradcam(
    original_bgr: np.ndarray,
    heatmap: np.ndarray,
    alpha: float = 0.4,
) -> np.ndarray:
    """
    Apply a JET colourmap to the Grad-CAM heatmap and blend it over
    the original image.

    Args:
        original_bgr: Original image in BGR format (uint8, 224×224×3).
        heatmap: Normalised heatmap (float32, 224×224).
        alpha: Opacity of the heatmap overlay (0=invisible, 1=full).

    Returns:
        Blended overlay image as uint8 BGR array (224×224×3).
    """
    heatmap_uint8 = np.uint8(255 * heatmap)
    jet = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_JET)  # (224,224,3) BGR
    overlay = cv2.addWeighted(original_bgr, 1 - alpha, jet, alpha, 0)
    return overlay


def extract_hotspots(heatmap: np.ndarray, top_n: int = 3) -> List[dict]:
    """
    Find the coordinates of the top-N activation peaks in the heatmap.

    Args:
        heatmap: Float32 array (224, 224) with values in [0, 1].
        top_n: Number of hotspots to return.

    Returns:
        List of dicts: [{x, y, intensity}, …] sorted by intensity descending.
    """
    flat = heatmap.ravel()
    indices = np.argsort(flat)[::-1][:top_n * 10]  # oversample to skip duplicates

    spots = []
    seen_regions: List[Tuple[int, int]] = []

    for idx in indices:
        if len(spots) >= top_n:
            break
        y, x = divmod(int(idx), heatmap.shape[1])
        # Skip if too close to an already-found spot (within 20px)
        too_close = any(abs(x - sx) < 20 and abs(y - sy) < 20 for sx, sy in seen_regions)
        if not too_close:
            spots.append({"x": x, "y": y, "intensity": float(heatmap[y, x])})
            seen_regions.append((x, y))

    return spots


# ─── Risk Level ───────────────────────────────────────────────────────────────

def compute_risk_level(confidence: float, prediction: str) -> str:
    """
    Assign a risk level based on prediction and confidence score.

    Risk is highest when the model is *very confident* about a defect,
    and also elevated when confidence is low (uncertain prediction).

    Args:
        confidence: Model output probability [0, 1].
        prediction: "defective" or "good".

    Returns:
        "high", "medium", or "low".
    """
    if prediction == "defective":
        if confidence >= 0.90:
            return "high"
        elif confidence >= 0.75:
            return "medium"
        else:
            return "low"
    else:
        # Good parts: high confidence good → low risk
        if confidence >= 0.85:
            return "low"
        elif confidence >= 0.70:
            return "medium"
        else:
            return "high"  # uncertain — treat with caution


# ─── File Saving ─────────────────────────────────────────────────────────────

def save_image_to_disk(image_bytes: bytes, path: Path) -> None:
    """Write raw image bytes to disk, creating parent directories as needed."""
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(image_bytes)


def save_array_as_png(array: np.ndarray, path: Path) -> None:
    """Save a numpy uint8 array as a PNG file."""
    path.parent.mkdir(parents=True, exist_ok=True)
    img = Image.fromarray(array.astype(np.uint8))
    img.save(str(path), format="PNG")
