/**
 * Mock data layer — produces realistic static responses so the frontend
 * works as a fully interactive demo without a live FastAPI backend.
 * All random values are seeded for deterministic renders.
 */

import { format, subDays } from "date-fns";

// ─── Deterministic Pseudo-Random ──────────────────────────────────────────
let _seed = 42;
function rand() {
  _seed = (_seed * 1664525 + 1013904223) & 0xffffffff;
  return ((_seed >>> 0) / 4294967296);
}
function randBetween(min, max) {
  return min + rand() * (max - min);
}
function randInt(min, max) {
  return Math.floor(randBetween(min, max + 1));
}
function randChoice(arr) {
  return arr[randInt(0, arr.length - 1)];
}

// ─── Colour-safe minimal 1×1 placeholder images ──────────────────────────
// A tiny red PNG (1×1, base64) used as defect thumbnail placeholder
const RED_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwADhQGAWjR9awAAAABJRU5ErkJggg==";
// A tiny green PNG
const GREEN_PNG =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==";

// Real sample image paths for use in InspectImage demo
export const SAMPLE_IMAGES = {
  defective: "/casting_defect_sample.jpg",
  good: "/casting_good_sample.jpg",
};

// ─── Realistic file names ─────────────────────────────────────────────────
const FILENAMES = [
  "casting_part_001.jpg", "casting_part_002.jpg", "casting_part_003.jpg",
  "casting_part_004.jpg", "casting_part_005.jpg", "pump_impeller_A.jpg",
  "pump_impeller_B.jpg", "valve_body_12.jpg", "rotor_disc_09.jpg",
  "housing_cast_07.jpg", "flange_L_34.jpg", "bracket_unit_55.jpg",
  "gear_blank_22.jpg", "bearing_race_11.jpg", "manifold_cast_88.jpg",
  "turbine_blade_44.jpg", "cylinder_head_03.jpg", "crankshaft_06.jpg",
  "diff_housing_29.jpg", "oil_pump_body.jpg",
];

// ─── Generate Grad-CAM placeholder (gradient circle SVG as base64) ────────
function makeFakeGradcam(isDefective) {
  const col = isDefective ? "#DC2626" : "#16A34A";
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="224" height="224">
    <defs>
      <radialGradient id="g" cx="55%" cy="45%" r="50%">
        <stop offset="0%" stop-color="${col}" stop-opacity="0.9"/>
        <stop offset="60%" stop-color="${col}" stop-opacity="0.4"/>
        <stop offset="100%" stop-color="#1e3a5f" stop-opacity="0.1"/>
      </radialGradient>
    </defs>
    <rect width="224" height="224" fill="#1e3a5f"/>
    <ellipse cx="125" cy="100" rx="80" ry="70" fill="url(#g)"/>
    <circle cx="125" cy="100" r="8" fill="white" opacity="0.8"/>
  </svg>`;
  return btoa(svg);
}

// ─── Generate 200 seeded inspection records ───────────────────────────────
function generateInspections(count = 200) {
  const records = [];
  for (let i = 1; i <= count; i++) {
    const isDefective = rand() < 0.35;
    const confidence = isDefective
      ? randBetween(0.61, 0.99)
      : randBetween(0.72, 0.99);
    const daysAgo = randBetween(0, 14);
    const created = subDays(new Date(), daysAgo);
    created.setHours(randInt(6, 18), randInt(0, 59));

    records.push({
      id: i,
      filename: randChoice(FILENAMES),
      prediction: isDefective ? "defective" : "good",
      confidence: parseFloat(confidence.toFixed(4)),
      risk_level:
        confidence > 0.9 ? "high" : confidence > 0.75 ? "medium" : "low",
      model_used: randChoice(["cnn", "mobilenet"]),
      inference_time_ms: parseFloat(randBetween(12, 48).toFixed(2)),
      batch_id: rand() < 0.3 ? randInt(1, 20) : null,
      created_at: created.toISOString(),
      thumbnail: isDefective ? RED_PNG : GREEN_PNG,
      gradcam_overlay: makeFakeGradcam(isDefective),
    });
  }
  return records.sort(
    (a, b) => new Date(b.created_at) - new Date(a.created_at)
  );
}

export const MOCK_INSPECTIONS = generateInspections(200);

// ─── Overview Analytics ───────────────────────────────────────────────────
function buildOverview() {
  const today = new Date().toISOString().slice(0, 10);

  const todayRecs = MOCK_INSPECTIONS.filter(
    (r) => r.created_at.slice(0, 10) === today
  );
  const defectToday = todayRecs.filter((r) => r.prediction === "defective");
  const defectRateToday =
    todayRecs.length > 0
      ? parseFloat(((defectToday.length / todayRecs.length) * 100).toFixed(1))
      : 4.2;

  const weekCut = subDays(new Date(), 7).toISOString();
  const weekRecs = MOCK_INSPECTIONS.filter((r) => r.created_at >= weekCut);
  const defectRateWeek = parseFloat(
    ((weekRecs.filter((r) => r.prediction === "defective").length /
      Math.max(weekRecs.length, 1)) *
      100).toFixed(1)
  );

  const avgConf = parseFloat(
    (
      MOCK_INSPECTIONS.reduce((s, r) => s + r.confidence, 0) /
      MOCK_INSPECTIONS.length
    ).toFixed(4)
  );

  const passToday = todayRecs.filter((r) => r.prediction === "good").length;
  const failTotal = MOCK_INSPECTIONS.filter(
    (r) => r.prediction === "defective"
  ).length;
  const passTotal = MOCK_INSPECTIONS.filter(
    (r) => r.prediction === "good"
  ).length;

  // 14-day trend
  const trend = Array.from({ length: 14 }, (_, i) => {
    const d = subDays(new Date(), 13 - i);
    const dateStr = format(d, "MMM dd");
    const key = format(d, "yyyy-MM-dd");
    const recs = MOCK_INSPECTIONS.filter((r) => r.created_at.slice(0, 10) === key);
    const def = recs.filter((r) => r.prediction === "defective");
    const total = recs.length || randInt(8, 22);
    const defCount = def.length || randInt(0, Math.floor(total * 0.4));
    return {
      date: dateStr,
      defect_rate: parseFloat(((defCount / total) * 100).toFixed(1)),
      total,
    };
  });

  // Confidence histogram buckets
  const buckets = [
    { bucket: "50–60%", count: 0 },
    { bucket: "60–70%", count: 0 },
    { bucket: "70–80%", count: 0 },
    { bucket: "80–90%", count: 0 },
    { bucket: "90–100%", count: 0 },
  ];
  MOCK_INSPECTIONS.forEach((r) => {
    const pct = r.confidence * 100;
    if (pct < 60) buckets[0].count++;
    else if (pct < 70) buckets[1].count++;
    else if (pct < 80) buckets[2].count++;
    else if (pct < 90) buckets[3].count++;
    else buckets[4].count++;
  });

  return {
    total_inspections: MOCK_INSPECTIONS.length,
    defect_rate_today: defectRateToday,
    defect_rate_week: defectRateWeek,
    avg_confidence: avgConf,
    pass_count: passToday,
    fail_count: defectToday.length,
    pass_total: passTotal,
    fail_total: failTotal,
    trend,
    defect_by_confidence: buckets,
    recent: MOCK_INSPECTIONS.slice(0, 10),
  };
}

export const MOCK_OVERVIEW = buildOverview();

// ─── Model Info ───────────────────────────────────────────────────────────
export const MOCK_MODEL_INFO = {
  models: [
    {
      name: "Custom CNN",
      key: "cnn",
      accuracy: 0.9312,
      auc: 0.9741,
      f1: 0.9187,
      precision: 0.9056,
      recall: 0.9322,
      inference_ms: 38.4,
      size_mb: 12.7,
      status: "active",
    },
    {
      name: "MobileNetV2",
      key: "mobilenet",
      accuracy: 0.9681,
      auc: 0.9923,
      f1: 0.9624,
      precision: 0.9589,
      recall: 0.9661,
      inference_ms: 18.2,
      size_mb: 14.2,
      status: "active",
    },
  ],
  tflite_sizes: {
    h5_mb: 14.2,
    tflite_mb: 3.6,
    tflite_int8_mb: 1.9,
  },
  confusion_matrix: {
    cnn: [
      [821, 62],
      [54, 696],
    ],
    mobilenet: [
      [851, 32],
      [28, 722],
    ],
  },
  // ROC curve points (fpr, tpr) generated from a realistic AUC curve
  roc_curve: {
    cnn: generateROC(0.9741),
    mobilenet: generateROC(0.9923),
  },
};

function generateROC(auc) {
  // Generate synthetic ROC points that approximate the given AUC
  const points = [{ fpr: 0, tpr: 0 }];
  const steps = 20;
  for (let i = 1; i <= steps; i++) {
    const fpr = i / steps;
    // Convex curve: tpr ≈ fpr^(1/(auc*2)) approximation
    const tpr = Math.min(1, Math.pow(fpr, Math.max(0.05, 1 - auc)));
    points.push({
      fpr: parseFloat(fpr.toFixed(3)),
      tpr: parseFloat(tpr.toFixed(3)),
    });
  }
  return points;
}

// ─── Mock API functions ───────────────────────────────────────────────────
let _nextId = 201;

/**
 * Simulates POST /api/inspect/single with a short processing delay.
 * @param {File} file
 * @param {string} modelChoice
 * @returns {Promise<object>}
 */
export async function mockInspectSingle(file, modelChoice) {
  await delay(1200 + Math.random() * 800);

  const isDefective = Math.random() < 0.38;
  const confidence = isDefective
    ? randBetween(0.63, 0.98)
    : randBetween(0.74, 0.99);
  const riskLevel =
    confidence > 0.9 ? "high" : confidence > 0.75 ? "medium" : "low";

  return {
    inspection_id: _nextId++,
    prediction: isDefective ? "defective" : "good",
    confidence: parseFloat(confidence.toFixed(4)),
    risk_level: riskLevel,
    gradcam_overlay: makeFakeGradcam(isDefective),
    heatmap_regions: [
      { x: 125, y: 98, intensity: 0.92 },
      { x: 88, y: 134, intensity: 0.71 },
      { x: 160, y: 72, intensity: 0.58 },
    ],
    inference_time_ms: parseFloat(randBetween(12, 48).toFixed(2)),
    model_used: modelChoice,
  };
}

/**
 * Simulates POST /api/inspect/batch.
 * @param {File[]} files
 * @param {string} modelChoice
 * @returns {Promise<object>}
 */
export async function mockInspectBatch(files, modelChoice) {
  await delay(1500 + files.length * 300);

  const results = files.map((f) => {
    const isDefective = Math.random() < 0.38;
    const confidence = isDefective
      ? randBetween(0.63, 0.98)
      : randBetween(0.74, 0.99);
    return {
      filename: f.name,
      prediction: isDefective ? "defective" : "good",
      confidence: parseFloat(confidence.toFixed(4)),
      gradcam_overlay: makeFakeGradcam(isDefective),
    };
  });

  const defective = results.filter((r) => r.prediction === "defective").length;
  const good = results.length - defective;

  return {
    batch_id: randInt(100, 999),
    total: results.length,
    defective,
    good,
    defect_rate: parseFloat(((defective / results.length) * 100).toFixed(1)),
    results,
    report_url: "#",
  };
}

/**
 * Simulates GET /api/analytics/overview.
 */
export async function mockFetchOverview() {
  await delay(400);
  return MOCK_OVERVIEW;
}

/**
 * Simulates GET /api/inspections with pagination and filtering.
 */
export async function mockFetchInspections({
  page = 1,
  limit = 20,
  filter = "all",
  model = "all",
  sort = "created_at",
  search = "",
} = {}) {
  await delay(350);

  let items = [...MOCK_INSPECTIONS];

  if (filter === "defective")
    items = items.filter((r) => r.prediction === "defective");
  else if (filter === "good")
    items = items.filter((r) => r.prediction === "good");

  if (model !== "all") items = items.filter((r) => r.model_used === model);

  if (search)
    items = items.filter((r) =>
      r.filename.toLowerCase().includes(search.toLowerCase())
    );

  const total = items.length;
  const start = (page - 1) * limit;
  const paginated = items.slice(start, start + limit);

  return { items: paginated, total, page, limit };
}

/**
 * Simulates GET /api/inspections/:id.
 */
export async function mockFetchInspectionById(id) {
  await delay(200);
  const rec = MOCK_INSPECTIONS.find((r) => r.id === parseInt(id));
  if (!rec) throw new Error("Inspection not found");
  return rec;
}

/**
 * Simulates GET /api/model/info.
 */
export async function mockFetchModelInfo() {
  await delay(500);
  return MOCK_MODEL_INFO;
}

function delay(ms) {
  return new Promise((res) => setTimeout(res, ms));
}
