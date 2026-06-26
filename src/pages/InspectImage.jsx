import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  Upload,
  ScanLine,
  Loader2,
  Zap,
  AlertTriangle,
  Clock,
  ChevronDown,
  ChevronUp,
  ImageIcon,
} from "lucide-react";
import { useInspection } from "../hooks/useInspection";
import GradCamViewer from "../components/GradCamViewer";
import DefectBadge from "../components/DefectBadge";
import ConfidenceBar from "../components/ConfidenceBar";
import BatchUploader from "../components/BatchUploader";
import { SAMPLE_IMAGES } from "../api/mockData";

const MODEL_OPTIONS = [
  { key: "mobilenet", label: "MobileNetV2", desc: "96.8% accuracy · 18ms" },
  { key: "cnn", label: "Custom CNN", desc: "93.1% accuracy · 38ms" },
];

const RISK_CONFIG = {
  high: { color: "text-red-700 bg-red-50 border-red-200", label: "HIGH RISK" },
  medium: {
    color: "text-amber-700 bg-amber-50 border-amber-200",
    label: "MEDIUM RISK",
  },
  low: {
    color: "text-green-700 bg-green-50 border-green-200",
    label: "LOW RISK",
  },
};

export default function InspectImage() {
  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState(null);
  const [modelChoice, setModelChoice] = useState("mobilenet");
  const [showBatch, setShowBatch] = useState(false);

  const { result, batchResult, loading, error, inspectSingle, inspectBatch, reset } =
    useInspection();

  const onDrop = useCallback(
    (accepted) => {
      const file = accepted[0];
      if (!file) return;
      setSelectedFile(file);
      setPreviewUrl(URL.createObjectURL(file));
      reset();
    },
    [reset]
  );

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".bmp", ".webp"] },
    multiple: false,
    disabled: loading,
  });

  async function handleInspect() {
    if (!selectedFile || loading) return;
    await inspectSingle(selectedFile, modelChoice);
  }

  async function handleBatchRun(files, model) {
    await inspectBatch(files, model);
  }

  const risk = result ? RISK_CONFIG[result.risk_level] : null;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* ── LEFT: Upload Panel ── */}
      <div className="space-y-5">
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Upload Part Image
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              JPG, PNG, BMP — max 10 MB
            </p>
          </div>

          {/* Drop zone */}
          <div
            {...getRootProps()}
            className={`border-2 border-dashed rounded-xl p-8 text-center cursor-pointer transition-all duration-200 ${
              isDragActive
                ? "border-blue-500 bg-blue-50"
                : "border-slate-300 bg-slate-50 hover:border-blue-400 hover:bg-blue-50/30"
            } ${loading ? "opacity-60 cursor-not-allowed" : ""}`}
          >
            <input {...getInputProps()} />
            {previewUrl ? (
              <div className="space-y-3">
                <img
                  src={previewUrl}
                  alt="Preview"
                  className="mx-auto max-h-[220px] max-w-full rounded-lg object-contain border border-slate-200 shadow-sm"
                />
                <p className="text-sm text-slate-500">
                  {selectedFile?.name} ·{" "}
                  {(selectedFile?.size / 1024).toFixed(0)} KB
                </p>
                <p className="text-xs text-blue-600">
                  Drop another image to replace
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                <Upload
                  size={36}
                  className={`mx-auto ${
                    isDragActive ? "text-blue-500" : "text-slate-300"
                  }`}
                />
                <div>
                  <p className="text-sm font-medium text-slate-600">
                    {isDragActive
                      ? "Drop it here!"
                      : "Drop image or click to browse"}
                  </p>
                  <p className="text-xs text-slate-400 mt-1">
                    Casting, pump impeller, rotor disc, etc.
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Quick demo samples */}
          <div>
            <p className="text-sm font-semibold text-slate-700 mb-2 flex items-center gap-1.5">
              <ImageIcon size={14} className="text-slate-400" />
              Quick Demo Samples
            </p>
            <div className="grid grid-cols-2 gap-2">
              {[
                { label: "Defective Part", src: SAMPLE_IMAGES.defective, tag: "defective" },
                { label: "Good Part", src: SAMPLE_IMAGES.good, tag: "good" },
              ].map((s) => (
                <button
                  key={s.tag}
                  disabled={loading}
                  onClick={async () => {
                    const resp = await fetch(s.src);
                    const blob = await resp.blob();
                    const file = new File([blob], `sample_${s.tag}.jpg`, { type: "image/jpeg" });
                    setSelectedFile(file);
                    setPreviewUrl(URL.createObjectURL(blob));
                    reset();
                  }}
                  className="relative overflow-hidden rounded-xl border-2 border-slate-200 hover:border-blue-400 transition-colors group disabled:opacity-50"
                >
                  <img
                    src={s.src}
                    alt={s.label}
                    className="w-full h-16 object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/30 flex items-end">
                    <span className={`w-full text-center text-xs font-semibold py-1 ${
                      s.tag === "defective" ? "bg-red-600/80 text-white" : "bg-green-600/80 text-white"
                    }`}>{s.label}</span>
                  </div>
                </button>
              ))}
            </div>
          </div>

          {/* Model selector */}
          <div>
            <p className="text-sm font-semibold text-slate-700 mb-2">
              Select Model
            </p>
            <div className="grid grid-cols-2 gap-2">
              {MODEL_OPTIONS.map((opt) => (
                <button
                  key={opt.key}
                  onClick={() => setModelChoice(opt.key)}
                  disabled={loading}
                  className={`p-3 rounded-xl border-2 text-left transition-all duration-150 ${
                    modelChoice === opt.key
                      ? "border-blue-500 bg-blue-50"
                      : "border-slate-200 hover:border-slate-300"
                  } disabled:opacity-50`}
                >
                  <p
                    className={`text-sm font-semibold ${
                      modelChoice === opt.key
                        ? "text-blue-700"
                        : "text-slate-700"
                    }`}
                  >
                    {opt.label}
                  </p>
                  <p className="text-xs text-slate-500 mt-0.5">{opt.desc}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Inspect button */}
          <button
            onClick={handleInspect}
            disabled={!selectedFile || loading}
            className="w-full flex items-center justify-center gap-2.5 py-3.5 rounded-xl bg-blue-600 text-white font-semibold text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-blue-700 active:scale-[0.98] transition-all duration-150 shadow-lg shadow-blue-600/20"
          >
            {loading && !batchResult ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Analysing…
              </>
            ) : (
              <>
                <ScanLine size={18} />
                Inspect Part
              </>
            )}
          </button>

          {error && (
            <div className="flex items-start gap-2.5 bg-red-50 border border-red-200 rounded-xl p-3">
              <AlertTriangle size={16} className="text-red-500 shrink-0 mt-0.5" />
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}
        </div>

        {/* Batch Inspect section */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
          <button
            className="w-full flex items-center justify-between px-6 py-4 hover:bg-slate-50 transition-colors"
            onClick={() => setShowBatch((s) => !s)}
          >
            <div className="text-left">
              <p className="text-sm font-semibold text-[#0F172A]">
                Batch Inspect
              </p>
              <p className="text-xs text-slate-500">
                Upload and inspect multiple images at once
              </p>
            </div>
            {showBatch ? (
              <ChevronUp size={18} className="text-slate-400" />
            ) : (
              <ChevronDown size={18} className="text-slate-400" />
            )}
          </button>
          {showBatch && (
            <div className="px-6 pb-6 border-t border-slate-100">
              <div className="pt-4">
                <BatchUploader
                  onBatchRun={handleBatchRun}
                  loading={loading}
                  modelChoice={modelChoice}
                />
              </div>
            </div>
          )}
        </div>
      </div>

      {/* ── RIGHT: Results Panel ── */}
      <div className="space-y-5">
        {/* Single result */}
        {result && !batchResult && (
          <>
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
              <div className="flex items-center justify-between">
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Inspection Result
                </h2>
                <span className="flex items-center gap-1.5 text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full">
                  <Clock size={12} />
                  {result.inference_time_ms}ms
                </span>
              </div>

              {/* Verdict */}
              <div className="flex flex-col items-center gap-3 py-4 bg-slate-50 rounded-xl">
                <DefectBadge status={result.prediction} size="lg" />
                {risk && (
                  <span
                    className={`text-xs font-bold px-3 py-1 rounded-full border ${risk.color}`}
                  >
                    {risk.label}
                  </span>
                )}
              </div>

              {/* Confidence */}
              <ConfidenceBar value={result.confidence} animate={true} />

              {/* Meta */}
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Model</p>
                  <p className="text-sm font-semibold text-slate-800 mt-0.5">
                    {result.model_used === "cnn"
                      ? "Custom CNN"
                      : "MobileNetV2"}
                  </p>
                </div>
                <div className="bg-slate-50 rounded-xl p-3">
                  <p className="text-xs text-slate-500">Inspection ID</p>
                  <p className="text-sm font-semibold text-slate-800 mt-0.5">
                    #{result.inspection_id}
                  </p>
                </div>
              </div>
            </div>

            {/* Grad-CAM viewer */}
            <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Zap size={16} className="text-blue-600" />
                <h2 className="text-base font-semibold text-[#0F172A]">
                  Grad-CAM Explanation
                </h2>
              </div>
              <p className="text-xs text-slate-500">
                Heat map shows which regions of the part influenced the
                classification decision most strongly.
              </p>
              <GradCamViewer
                originalSrc={previewUrl}
                heatmapBase64={result.gradcam_overlay}
                hotspots={result.heatmap_regions}
              />
            </div>
          </>
        )}

        {/* Batch result */}
        {batchResult && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6 space-y-5">
            <h2 className="text-base font-semibold text-[#0F172A]">
              Batch Report — ID #{batchResult.batch_id}
            </h2>

            {/* Summary cards */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {[
                { label: "Total", value: batchResult.total, color: "text-slate-800" },
                {
                  label: "Defective",
                  value: batchResult.defective,
                  color: "text-red-600",
                },
                {
                  label: "Good",
                  value: batchResult.good,
                  color: "text-green-600",
                },
                {
                  label: "Defect Rate",
                  value: `${batchResult.defect_rate}%`,
                  color:
                    batchResult.defect_rate > 5
                      ? "text-red-600"
                      : "text-green-600",
                },
              ].map((s) => (
                <div
                  key={s.label}
                  className="bg-slate-50 rounded-xl p-3 text-center"
                >
                  <p className={`text-xl font-bold ${s.color}`}>{s.value}</p>
                  <p className="text-xs text-slate-500">{s.label}</p>
                </div>
              ))}
            </div>

            {/* Result rows */}
            <div className="divide-y divide-slate-100 max-h-96 overflow-y-auto">
              {batchResult.results.map((r, i) => (
                <div key={i} className="flex items-center gap-3 py-3">
                  <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 border border-slate-200 shrink-0">
                    <img
                      src={`data:image/png;base64,${r.gradcam_overlay}`}
                      alt={r.filename}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-800 truncate">
                      {r.filename}
                    </p>
                  </div>
                  <DefectBadge status={r.prediction} size="sm" />
                  <span className="text-xs text-slate-500 tabular-nums w-12 text-right">
                    {(r.confidence * 100).toFixed(1)}%
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Empty state */}
        {!result && !batchResult && !loading && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 flex flex-col items-center justify-center text-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center">
              <ScanLine size={28} className="text-slate-300" />
            </div>
            <div>
              <p className="text-base font-semibold text-slate-700">
                No inspection yet
              </p>
              <p className="text-sm text-slate-400 mt-1">
                Upload a part image and click "Inspect Part" to run the
                AI defect detection pipeline.
              </p>
            </div>
            <div className="grid grid-cols-3 gap-3 w-full max-w-xs mt-2">
              {["Upload", "Classify", "Grad-CAM"].map((step, i) => (
                <div key={step} className="text-center">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 font-bold text-sm flex items-center justify-center mx-auto mb-1">
                    {i + 1}
                  </div>
                  <p className="text-xs text-slate-500">{step}</p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Loading state */}
        {loading && !batchResult && (
          <div className="bg-white rounded-2xl border border-[#E2E8F0] p-12 flex flex-col items-center justify-center gap-5">
            <div className="relative w-20 h-20">
              <div className="absolute inset-0 rounded-full border-4 border-slate-100" />
              <div className="absolute inset-0 rounded-full border-4 border-blue-600 border-t-transparent animate-spin" />
              <div className="absolute inset-0 flex items-center justify-center">
                <ScanLine size={22} className="text-blue-600" />
              </div>
            </div>
            <div className="text-center">
              <p className="text-base font-semibold text-slate-700">
                Analysing part…
              </p>
              <p className="text-sm text-slate-400 mt-1">
                Running inference and computing Grad-CAM heatmap
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
