import { useState, useEffect } from "react";
import { mockFetchModelInfo } from "../api/mockData";
import ConfusionMatrix from "../components/ConfusionMatrix";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import {
  Download,
  CheckCircle2,
  AlertCircle,
  Loader2,
  FileBox,
  Cpu,
  Zap,
  HardDrive,
} from "lucide-react";

const METRIC_COLS = [
  { key: "accuracy", label: "Accuracy", pct: true },
  { key: "auc", label: "AUC-ROC", pct: true },
  { key: "f1", label: "F1", pct: true },
  { key: "precision", label: "Precision", pct: true },
  { key: "recall", label: "Recall", pct: true },
  { key: "inference_ms", label: "Inference (ms)", pct: false, suffix: "ms" },
  { key: "size_mb", label: "Size (MB)", pct: false, suffix: " MB" },
];

const ROC_TOOLTIP = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow p-2.5 text-xs">
      {payload.map((p) => (
        <div key={p.name} className="flex gap-2 items-center">
          <span style={{ color: p.color }}>●</span>
          <span className="text-slate-600">{p.name}:</span>
          <span className="font-bold">TPR {(p.value * 100).toFixed(1)}%</span>
        </div>
      ))}
      <p className="text-slate-400 mt-0.5">
        FPR: {(payload[0]?.payload?.fpr * 100).toFixed(1)}%
      </p>
    </div>
  );
};

export default function ModelInsights() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [activeModel, setActiveModel] = useState("mobilenet");

  useEffect(() => {
    mockFetchModelInfo()
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64 gap-3">
        <Loader2 size={24} className="animate-spin text-blue-600" />
        <p className="text-slate-600">Loading model metrics…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 rounded-xl p-4">
        <AlertCircle size={18} className="text-red-500" />
        <p className="text-red-700">{error}</p>
      </div>
    );
  }

  const { models, tflite_sizes, confusion_matrix, roc_curve } = data;

  // Merge ROC data for Recharts
  const rocData = roc_curve.mobilenet.map((pt, i) => ({
    fpr: pt.fpr,
    mobilenet: pt.tpr,
    cnn: roc_curve.cnn[i]?.tpr ?? pt.tpr,
  }));

  // TFLite size reductions
  const tflitePct = (
    ((tflite_sizes.h5_mb - tflite_sizes.tflite_mb) / tflite_sizes.h5_mb) *
    100
  ).toFixed(0);
  const int8Pct = (
    ((tflite_sizes.h5_mb - tflite_sizes.tflite_int8_mb) / tflite_sizes.h5_mb) *
    100
  ).toFixed(0);

  return (
    <div className="space-y-6">
      {/* Model Comparison Table */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Model Comparison
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Performance metrics on the test set (633 images)
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50">
                <th className="text-left px-6 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Model
                </th>
                {METRIC_COLS.map((c) => (
                  <th
                    key={c.key}
                    className="text-right px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider"
                  >
                    {c.label}
                  </th>
                ))}
                <th className="text-center px-4 py-3 text-xs font-semibold text-slate-500 uppercase tracking-wider">
                  Status
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {models.map((m) => (
                <tr
                  key={m.key}
                  className={`hover:bg-slate-50 transition-colors ${
                    m.key === activeModel
                      ? "border-l-4 border-l-blue-500"
                      : ""
                  }`}
                >
                  <td className="px-6 py-4">
                    <div className="flex items-center gap-2">
                      <Cpu size={15} className="text-blue-600" />
                      <div>
                        <p className="font-semibold text-[#0F172A]">{m.name}</p>
                        {m.key === activeModel && (
                          <p className="text-xs text-blue-600">Active</p>
                        )}
                      </div>
                    </div>
                  </td>
                  {METRIC_COLS.map((c) => {
                    const val = m[c.key];
                    const display = c.pct
                      ? `${(val * 100).toFixed(2)}%`
                      : `${typeof val === "number" ? val.toFixed(1) : val}${c.suffix ?? ""}`;
                    const isTop = models.every(
                      (other) =>
                        other.key === m.key ||
                        (c.key === "inference_ms" || c.key === "size_mb"
                          ? val <= other[c.key]
                          : val >= other[c.key])
                    );
                    return (
                      <td
                        key={c.key}
                        className={`text-right px-4 py-4 tabular-nums font-medium ${
                          isTop ? "text-green-700" : "text-slate-700"
                        }`}
                      >
                        {display}
                        {isTop && (
                          <span className="ml-1 text-green-500 text-xs">↑</span>
                        )}
                      </td>
                    );
                  })}
                  <td className="text-center px-4 py-4">
                    <span className="inline-flex items-center gap-1 text-xs font-semibold px-2.5 py-1 rounded-full bg-green-50 text-green-700">
                      <CheckCircle2 size={12} />
                      Active
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Confusion Matrices */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A] mb-1">
          Confusion Matrices
        </h2>
        <p className="text-sm text-slate-500 mb-6">
          TP = True Positive (defect caught) · FN = False Negative (missed defect — critical)
        </p>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-10">
          {models.map((m) => (
            <ConfusionMatrix
              key={m.key}
              matrix={confusion_matrix[m.key]}
              modelName={m.name}
            />
          ))}
        </div>
      </div>

      {/* ROC Curve */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              ROC Curves
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              MobileNetV2 AUC = 0.9923 · Custom CNN AUC = 0.9741
            </p>
          </div>
        </div>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart
            data={rocData}
            margin={{ top: 8, right: 16, left: -4, bottom: 0 }}
          >
            <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
            <XAxis
              dataKey="fpr"
              tick={{ fontSize: 11, fill: "#94A3B8" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
              label={{
                value: "False Positive Rate",
                position: "insideBottom",
                offset: -2,
                fontSize: 11,
                fill: "#94A3B8",
              }}
            />
            <YAxis
              tick={{ fontSize: 11, fill: "#94A3B8" }}
              axisLine={false}
              tickLine={false}
              tickFormatter={(v) => `${(v * 100).toFixed(0)}%`}
              label={{
                value: "True Positive Rate",
                angle: -90,
                position: "insideLeft",
                offset: 12,
                fontSize: 11,
                fill: "#94A3B8",
              }}
            />
            <Tooltip content={<ROC_TOOLTIP />} />
            <Legend
              iconType="circle"
              iconSize={8}
              wrapperStyle={{ fontSize: 12 }}
            />
            {/* Random classifier diagonal */}
            <Line
              type="linear"
              dataKey="fpr"
              name="Random"
              stroke="#CBD5E1"
              strokeDasharray="4 3"
              strokeWidth={1}
              dot={false}
              hide
            />
            <ReferenceLine
              segment={[{ x: 0, y: 0 }, { x: 1, y: 1 }]}
              stroke="#CBD5E1"
              strokeDasharray="4 3"
              label={{ value: "Random", fontSize: 10, fill: "#CBD5E1" }}
            />
            <Line
              type="monotone"
              dataKey="mobilenet"
              name="MobileNetV2"
              stroke="#2563EB"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
            <Line
              type="monotone"
              dataKey="cnn"
              name="Custom CNN"
              stroke="#7C3AED"
              strokeWidth={2.5}
              dot={false}
              activeDot={{ r: 4 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* TFLite Export */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              TFLite Export — Edge Deployment
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Optimised models for on-device inference
            </p>
          </div>
          <a
            href="#"
            onClick={(e) => e.preventDefault()}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-xl text-sm font-semibold hover:bg-blue-700 transition-colors shadow-lg shadow-blue-600/20"
          >
            <Download size={16} />
            Download TFLite
          </a>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Original .h5 */}
          <div className="border-2 border-slate-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-slate-100 flex items-center justify-center">
                <HardDrive size={20} className="text-slate-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  Original .h5
                </p>
                <p className="text-xs text-slate-500">Full precision</p>
              </div>
            </div>
            <p className="text-3xl font-bold text-slate-800 tabular-nums">
              {tflite_sizes.h5_mb} MB
            </p>
            <div className="h-2 bg-slate-200 rounded-full">
              <div className="h-full w-full bg-slate-400 rounded-full" />
            </div>
            <span className="text-xs text-slate-400">Baseline</span>
          </div>

          {/* TFLite */}
          <div className="border-2 border-blue-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-blue-50 flex items-center justify-center">
                <FileBox size={20} className="text-blue-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">.tflite</p>
                <p className="text-xs text-slate-500">Default quantization</p>
              </div>
            </div>
            <p className="text-3xl font-bold text-blue-700 tabular-nums">
              {tflite_sizes.tflite_mb} MB
            </p>
            <div className="h-2 bg-blue-100 rounded-full">
              <div
                className="h-full bg-blue-500 rounded-full"
                style={{
                  width: `${(tflite_sizes.tflite_mb / tflite_sizes.h5_mb) * 100}%`,
                }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
              ↓ {tflitePct}% smaller
            </span>
          </div>

          {/* TFLite int8 */}
          <div className="border-2 border-green-200 rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2">
              <div className="w-10 h-10 rounded-xl bg-green-50 flex items-center justify-center">
                <Zap size={20} className="text-green-600" />
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-800">
                  .tflite int8
                </p>
                <p className="text-xs text-slate-500">Full integer quantization</p>
              </div>
            </div>
            <p className="text-3xl font-bold text-green-700 tabular-nums">
              {tflite_sizes.tflite_int8_mb} MB
            </p>
            <div className="h-2 bg-green-100 rounded-full">
              <div
                className="h-full bg-green-500 rounded-full"
                style={{
                  width: `${(tflite_sizes.tflite_int8_mb / tflite_sizes.h5_mb) * 100}%`,
                }}
              />
            </div>
            <span className="inline-flex items-center gap-1 text-xs font-bold text-green-700 bg-green-50 px-2 py-0.5 rounded-full">
              ↓ {int8Pct}% smaller
            </span>
          </div>
        </div>

        {/* Edge note */}
        <div className="mt-5 bg-slate-50 rounded-xl p-4 flex items-start gap-3">
          <Zap size={16} className="text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="text-sm font-semibold text-slate-700">
              Edge Deployment Ready
            </p>
            <p className="text-xs text-slate-500 mt-0.5">
              The int8 TFLite model runs on Raspberry Pi 4, NVIDIA Jetson Nano,
              and Coral Edge TPU — enabling real-time inspection at the
              production line without cloud connectivity. Int8 quantization
              reduces memory usage by ~87% vs the original .h5 with less
              than 0.5% accuracy degradation.
            </p>
          </div>
        </div>
      </div>

      {/* Key Design Decisions */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <h2 className="text-base font-semibold text-[#0F172A] mb-4">
          Key Design Decisions
        </h2>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {[
            {
              icon: "🎯",
              title: "Why Recall Over Precision?",
              body: "In defect detection, a False Negative (missing a real defect) is far more costly than a False Positive (stopping a good part). The model is optimised to maximise recall, accepting a small precision trade-off.",
            },
            {
              icon: "🔥",
              title: "Why Grad-CAM?",
              body: "Grad-CAM makes the model's decision transparent to quality inspectors. Instead of a black-box verdict, engineers can see exactly which region of the casting caused the 'defective' classification — building trust and enabling targeted process improvement.",
            },
            {
              icon: "📱",
              title: "Why MobileNetV2?",
              body: "MobileNetV2 uses depthwise separable convolutions — 8–9× fewer parameters than ResNet50 with comparable accuracy on binary classification tasks. This makes it suitable for edge deployment on factory-floor hardware with constrained compute budgets.",
            },
          ].map((d) => (
            <div
              key={d.title}
              className="bg-slate-50 rounded-xl p-4 space-y-2"
            >
              <p className="text-2xl">{d.icon}</p>
              <p className="text-sm font-semibold text-[#0F172A]">{d.title}</p>
              <p className="text-xs text-slate-500 leading-relaxed">{d.body}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
