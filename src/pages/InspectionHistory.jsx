import { useState, useEffect, useCallback } from "react";
import { mockFetchInspections } from "../api/mockData";
import DefectBadge from "../components/DefectBadge";
import ConfidenceBar from "../components/ConfidenceBar";
import GradCamViewer from "../components/GradCamViewer";
import {
  Search,
  ChevronLeft,
  ChevronRight,
  X,
  Eye,
  Filter,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { format } from "date-fns";

const FILTER_TABS = [
  { key: "all", label: "All" },
  { key: "defective", label: "Defective" },
  { key: "good", label: "Good" },
];

const MODEL_OPTS = [
  { value: "all", label: "All Models" },
  { value: "mobilenet", label: "MobileNetV2" },
  { value: "cnn", label: "Custom CNN" },
];

const LIMIT = 18;

export default function InspectionHistory() {
  const [items, setItems] = useState([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [filter, setFilter] = useState("all");
  const [model, setModel] = useState("all");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");

  const [selected, setSelected] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await mockFetchInspections({
        page,
        limit: LIMIT,
        filter,
        model,
        search,
      });
      setItems(data.items);
      setTotal(data.total);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [page, filter, model, search]);

  useEffect(() => {
    load();
  }, [load]);

  // Reset page on filter change
  useEffect(() => {
    setPage(1);
  }, [filter, model, search]);

  function handleSearch(e) {
    e.preventDefault();
    setSearch(searchInput);
  }

  const totalPages = Math.max(1, Math.ceil(total / LIMIT));

  return (
    <div className="space-y-5">
      {/* Filter bar */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-4">
        <div className="flex flex-wrap items-center gap-3">
          {/* Status tabs */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
            {FILTER_TABS.map((t) => (
              <button
                key={t.key}
                onClick={() => setFilter(t.key)}
                className={`px-3 py-1.5 rounded-lg text-sm font-medium transition-all ${
                  filter === t.key
                    ? "bg-white text-[#0F172A] shadow-sm"
                    : "text-slate-500 hover:text-slate-700"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          {/* Model filter */}
          <div className="flex items-center gap-2">
            <Filter size={14} className="text-slate-400" />
            <select
              value={model}
              onChange={(e) => setModel(e.target.value)}
              className="text-sm border border-slate-200 rounded-lg px-2.5 py-1.5 text-slate-700 bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              {MODEL_OPTS.map((o) => (
                <option key={o.value} value={o.value}>
                  {o.label}
                </option>
              ))}
            </select>
          </div>

          {/* Search */}
          <form onSubmit={handleSearch} className="flex items-center gap-2 ml-auto">
            <div className="relative">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search filename…"
                className="pl-9 pr-3 py-1.5 text-sm border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-52"
              />
            </div>
            <button
              type="submit"
              className="px-3 py-1.5 bg-blue-600 text-white text-sm rounded-lg font-medium hover:bg-blue-700 transition-colors"
            >
              Search
            </button>
            {search && (
              <button
                type="button"
                onClick={() => { setSearch(""); setSearchInput(""); }}
                className="text-slate-400 hover:text-slate-600"
              >
                <X size={16} />
              </button>
            )}
          </form>
        </div>

        <p className="text-xs text-slate-400 mt-3">
          {loading ? "Loading…" : `${total.toLocaleString()} inspections found`}
        </p>
      </div>

      {/* Error */}
      {error && (
        <div className="flex items-center gap-2.5 bg-red-50 border border-red-200 rounded-xl p-4">
          <AlertCircle size={16} className="text-red-500" />
          <p className="text-sm text-red-700">{error}</p>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {Array.from({ length: 9 }).map((_, i) => (
            <div
              key={i}
              className="bg-white rounded-2xl border border-slate-100 overflow-hidden animate-pulse"
            >
              <div className="h-40 bg-slate-100" />
              <div className="p-3 space-y-2">
                <div className="h-3 bg-slate-100 rounded w-3/4" />
                <div className="h-3 bg-slate-100 rounded w-1/2" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
          {items.map((rec) => (
            <HistoryCard
              key={rec.id}
              rec={rec}
              onSelect={() => setSelected(rec)}
            />
          ))}
          {items.length === 0 && (
            <div className="col-span-3 text-center py-16 text-slate-400">
              <p className="text-4xl mb-3">🔍</p>
              <p className="text-sm">No inspections match your filters</p>
            </div>
          )}
        </div>
      )}

      {/* Pagination */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2">
          <button
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={page === 1 || loading}
            className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <ChevronLeft size={16} />
          </button>

          {Array.from({ length: Math.min(7, totalPages) }, (_, i) => {
            let num;
            if (totalPages <= 7) num = i + 1;
            else if (page <= 4) num = i + 1;
            else if (page >= totalPages - 3) num = totalPages - 6 + i;
            else num = page - 3 + i;
            return (
              <button
                key={num}
                onClick={() => setPage(num)}
                className={`w-9 h-9 rounded-lg text-sm font-medium transition-all ${
                  page === num
                    ? "bg-blue-600 text-white"
                    : "border border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                {num}
              </button>
            );
          })}

          <button
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={page === totalPages || loading}
            className="p-2 rounded-lg border border-slate-200 text-slate-500 hover:bg-slate-50 disabled:opacity-40 transition-colors"
          >
            <ChevronRight size={16} />
          </button>
        </div>
      )}

      {/* Detail modal */}
      {selected && (
        <DetailModal rec={selected} onClose={() => setSelected(null)} />
      )}
    </div>
  );
}

// ─── History Card ─────────────────────────────────────────────────────────

function HistoryCard({ rec, onSelect }) {
  const [hover, setHover] = useState(false);
  return (
    <div
      className="bg-white rounded-2xl border border-[#E2E8F0] overflow-hidden cursor-pointer group hover:shadow-md transition-shadow duration-200"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
      onClick={onSelect}
    >
      <div className="relative h-40 bg-slate-900">
        <img
          src={`data:image/png;base64,${rec.thumbnail}`}
          alt={rec.filename}
          className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
        />
        {/* Badge overlay */}
        <div className="absolute top-2 right-2">
          <DefectBadge status={rec.prediction} size="sm" />
        </div>
        {/* Confidence bottom-left */}
        <div className="absolute bottom-2 left-2">
          <span className="bg-black/60 text-white text-xs px-2 py-0.5 rounded-full tabular-nums">
            {(rec.confidence * 100).toFixed(1)}%
          </span>
        </div>
        {/* View Heatmap hover button */}
        {hover && (
          <div className="absolute inset-0 bg-black/30 flex items-center justify-center">
            <button className="flex items-center gap-1.5 bg-white text-slate-800 text-xs font-semibold px-3 py-1.5 rounded-full shadow">
              <Eye size={12} />
              View Heatmap
            </button>
          </div>
        )}
      </div>
      <div className="p-3">
        <p className="text-xs font-medium text-slate-700 truncate">{rec.filename}</p>
        <p className="text-xs text-slate-400 mt-0.5">
          {format(new Date(rec.created_at), "MMM d, HH:mm")} ·{" "}
          {rec.model_used === "cnn" ? "CNN" : "MobileNetV2"}
        </p>
      </div>
    </div>
  );
}

// ─── Detail Modal ─────────────────────────────────────────────────────────

function DetailModal({ rec, onClose }) {
  return (
    <div
      className="fixed inset-0 bg-black/60 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between p-5 border-b border-slate-100">
          <div>
            <p className="text-base font-semibold text-[#0F172A]">
              Inspection #{rec.id}
            </p>
            <p className="text-xs text-slate-500 mt-0.5">{rec.filename}</p>
          </div>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-slate-100 transition-colors"
          >
            <X size={18} className="text-slate-500" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-5">
          {/* Verdict */}
          <div className="flex items-center gap-3">
            <DefectBadge status={rec.prediction} size="md" />
            <span className="text-sm text-slate-500">
              {(rec.confidence * 100).toFixed(2)}% confidence
            </span>
          </div>

          {/* Grad-CAM */}
          <GradCamViewer
            originalSrc={`data:image/png;base64,${rec.thumbnail}`}
            heatmapBase64={rec.gradcam_overlay}
            hotspots={[
              { x: 125, y: 98, intensity: 0.92 },
              { x: 88, y: 134, intensity: 0.71 },
            ]}
          />

          {/* Confidence bar */}
          <ConfidenceBar value={rec.confidence} animate />

          {/* Meta table */}
          <div className="grid grid-cols-2 gap-3">
            {[
              { label: "Model", value: rec.model_used === "cnn" ? "Custom CNN" : "MobileNetV2" },
              { label: "Inference", value: `${rec.inference_time_ms}ms` },
              { label: "Risk Level", value: rec.risk_level?.toUpperCase() ?? "—" },
              { label: "Batch ID", value: rec.batch_id ?? "—" },
              {
                label: "Timestamp",
                value: format(new Date(rec.created_at), "MMM d yyyy, HH:mm:ss"),
              },
            ].map((m) => (
              <div key={m.label} className="bg-slate-50 rounded-xl p-3">
                <p className="text-xs text-slate-500">{m.label}</p>
                <p className="text-sm font-semibold text-slate-800 mt-0.5">
                  {m.value}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
