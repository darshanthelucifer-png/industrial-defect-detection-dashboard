import client from "./client";

// ─── Inspection Endpoints ──────────────────────────────────────────────────

/**
 * POST /api/inspect/single
 * Runs single-image defect inspection with Grad-CAM.
 * @param {File} imageFile
 * @param {"cnn"|"mobilenet"} modelChoice
 * @returns {Promise<InspectionResult>}
 */
export async function inspectSingle(imageFile, modelChoice = "mobilenet") {
  const form = new FormData();
  form.append("file", imageFile);
  form.append("model_choice", modelChoice);
  const { data } = await client.post("/api/inspect/single", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

/**
 * POST /api/inspect/batch
 * Runs batch defect inspection on multiple images.
 * @param {File[]} imageFiles
 * @param {"cnn"|"mobilenet"} modelChoice
 * @returns {Promise<BatchResult>}
 */
export async function inspectBatch(imageFiles, modelChoice = "mobilenet") {
  const form = new FormData();
  imageFiles.forEach((f) => form.append("files", f));
  form.append("model_choice", modelChoice);
  const { data } = await client.post("/api/inspect/batch", form, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return data;
}

// ─── Analytics Endpoints ──────────────────────────────────────────────────

/**
 * GET /api/analytics/overview
 * Returns dashboard overview statistics.
 */
export async function fetchOverview() {
  const { data } = await client.get("/api/analytics/overview");
  return data;
}

// ─── Inspection History Endpoints ─────────────────────────────────────────

/**
 * GET /api/inspections
 * Paginated inspection history with optional filters.
 * @param {object} params
 */
export async function fetchInspections(params = {}) {
  const { data } = await client.get("/api/inspections", { params });
  return data;
}

/**
 * GET /api/inspections/:id
 * Full inspection record with base64 images.
 * @param {number} id
 */
export async function fetchInspectionById(id) {
  const { data } = await client.get(`/api/inspections/${id}`);
  return data;
}

// ─── Model Info Endpoints ─────────────────────────────────────────────────

/**
 * GET /api/model/info
 * Returns model comparison, confusion matrices, and TFLite sizes.
 */
export async function fetchModelInfo() {
  const { data } = await client.get("/api/model/info");
  return data;
}

/**
 * GET /api/model/export-tflite
 * Downloads the TFLite model file.
 */
export function getTFLiteDownloadUrl() {
  const base = import.meta.env.VITE_API_URL || "http://localhost:8000";
  return `${base}/api/model/export-tflite`;
}
