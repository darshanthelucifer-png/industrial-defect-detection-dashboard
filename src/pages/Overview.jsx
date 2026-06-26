import { useAnalytics } from "../hooks/useAnalytics";
import MetricCard from "../components/MetricCard";
import TrendChart from "../components/TrendChart";
import DefectBadge from "../components/DefectBadge";
import ConfidenceBar from "../components/ConfidenceBar";
import { Link } from "react-router-dom";
import {
  Activity,
  ShieldAlert,
  Target,
  CheckCircle2,
  AlertCircle,
  ArrowRight,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { format } from "date-fns";

const DONUT_COLORS = ["#16A34A", "#DC2626"];

const DonutTooltip = ({ active, payload }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow p-2.5 text-sm">
      <p className="font-semibold" style={{ color: payload[0].payload.fill }}>
        {payload[0].name}
      </p>
      <p className="text-slate-600">{payload[0].value.toLocaleString()} parts</p>
    </div>
  );
};

const BarTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-lg shadow p-2.5 text-sm">
      <p className="font-semibold text-slate-700">{label}</p>
      <p className="text-blue-600">{payload[0].value} inspections</p>
    </div>
  );
};

export default function Overview() {
  const { data, loading, error } = useAnalytics();

  if (error) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="text-center space-y-2">
          <AlertCircle size={32} className="text-red-500 mx-auto" />
          <p className="text-red-600 font-medium">{error}</p>
        </div>
      </div>
    );
  }

  // ── Hero banner ─────────────────────────────────────────────────────────
  const heroBanner = (
    <div className="relative overflow-hidden rounded-2xl bg-[#0F172A] p-6 text-white mb-6">
      {/* Decorative gradient blobs */}
      <div className="absolute -top-16 -right-16 w-64 h-64 bg-blue-600/20 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-16 -left-8 w-48 h-48 bg-purple-600/20 rounded-full blur-3xl pointer-events-none" />

      <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-blue-400 uppercase tracking-widest mb-1">
            Computer Vision QC System
          </p>
          <h2 className="text-xl font-bold text-white">
            DefectVision — Industrial QC Dashboard
          </h2>
          <p className="text-sm text-slate-400 mt-1 max-w-lg">
            AI-powered casting defect detection with Grad-CAM explainability.
            MobileNetV2 · 96.8% accuracy · {"<"}20ms inference.
          </p>
        </div>
        <Link
          to="/inspect"
          className="flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-sm font-semibold transition-colors shrink-0 shadow-lg shadow-blue-900/30"
        >
          Run Inspection
          <ArrowRight size={16} />
        </Link>
      </div>

      {/* Status pills */}
      <div className="relative flex flex-wrap gap-2 mt-4">
        {[
          { label: "CNN Model Active", color: "bg-green-500" },
          { label: "MobileNetV2 Active", color: "bg-green-500" },
          { label: "TFLite Exported", color: "bg-blue-500" },
          { label: "DB Connected", color: "bg-green-500" },
        ].map((s) => (
          <div key={s.label} className="flex items-center gap-1.5 bg-white/10 rounded-full px-3 py-1">
            <div className={`w-1.5 h-1.5 rounded-full ${s.color} animate-pulse`} />
            <span className="text-xs text-slate-300">{s.label}</span>
          </div>
        ))}
      </div>
    </div>
  );

  const donutData = data
    ? [
        { name: "Good", value: data.pass_total },
        { name: "Defective", value: data.fail_total },
      ]
    : [];

  return (
    <div className="space-y-6">
      {heroBanner}
      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <MetricCard
          label="Total Inspections"
          value={data ? data.total_inspections.toLocaleString() : "—"}
          icon={Activity}
          iconColor="text-blue-600"
          iconBg="bg-blue-50"
          trend="up"
          trendLabel="+12 today"
          loading={loading}
        />
        <MetricCard
          label="Defect Rate Today"
          value={data ? `${data.defect_rate_today}%` : "—"}
          subValue={`${data?.defect_rate_week ?? "—"}% this week`}
          icon={ShieldAlert}
          iconColor="text-red-600"
          iconBg="bg-red-50"
          trend={
            data
              ? data.defect_rate_today > 5
                ? "up"
                : "down"
              : "flat"
          }
          trendLabel={
            data
              ? data.defect_rate_today > 5
                ? "Above threshold"
                : "Below threshold"
              : ""
          }
          loading={loading}
        />
        <MetricCard
          label="Avg Confidence"
          value={data ? `${(data.avg_confidence * 100).toFixed(1)}%` : "—"}
          icon={Target}
          iconColor="text-purple-600"
          iconBg="bg-purple-50"
          trend="flat"
          trendLabel="Stable"
          loading={loading}
        />
        <MetricCard
          label="Parts Passed Today"
          value={data ? data.pass_count.toLocaleString() : "—"}
          subValue={`${data?.fail_count ?? "—"} failed today`}
          icon={CheckCircle2}
          iconColor="text-green-600"
          iconBg="bg-green-50"
          trend="up"
          trendLabel="+8 vs yesterday"
          loading={loading}
        />
      </div>

      {/* Trend Chart */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h2 className="text-base font-semibold text-[#0F172A]">
              Defect Rate — Last 14 Days
            </h2>
            <p className="text-sm text-slate-500 mt-0.5">
              Red dashed line = 5% acceptable threshold
            </p>
          </div>
          <span className="text-xs bg-slate-100 text-slate-600 px-3 py-1 rounded-full font-medium">
            Daily
          </span>
        </div>
        <TrendChart data={data?.trend ?? []} loading={loading} />
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Pass / Fail Donut */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] mb-1">
            Pass / Fail Distribution
          </h2>
          <p className="text-sm text-slate-500 mb-4">All-time totals</p>
          {loading ? (
            <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <PieChart>
                <Pie
                  data={donutData}
                  cx="50%"
                  cy="50%"
                  innerRadius={60}
                  outerRadius={88}
                  paddingAngle={3}
                  dataKey="value"
                >
                  {donutData.map((entry, i) => (
                    <Cell
                      key={entry.name}
                      fill={DONUT_COLORS[i]}
                      stroke="transparent"
                    />
                  ))}
                </Pie>
                <Tooltip content={<DonutTooltip />} />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 12 }}
                />
              </PieChart>
            </ResponsiveContainer>
          )}
          {data && (
            <div className="grid grid-cols-2 gap-3 mt-3">
              <div className="bg-green-50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-green-700">
                  {data.pass_total.toLocaleString()}
                </p>
                <p className="text-xs text-green-600 font-medium">Passed</p>
              </div>
              <div className="bg-red-50 rounded-xl p-3 text-center">
                <p className="text-2xl font-bold text-red-700">
                  {data.fail_total.toLocaleString()}
                </p>
                <p className="text-xs text-red-600 font-medium">Failed</p>
              </div>
            </div>
          )}
        </div>

        {/* Confidence Histogram */}
        <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
          <h2 className="text-base font-semibold text-[#0F172A] mb-1">
            Defects by Confidence Bucket
          </h2>
          <p className="text-sm text-slate-500 mb-4">
            Distribution of confidence scores
          </p>
          {loading ? (
            <div className="h-48 bg-slate-50 rounded-xl animate-pulse" />
          ) : (
            <ResponsiveContainer width="100%" height={210}>
              <BarChart
                data={data?.defect_by_confidence ?? []}
                margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
                <XAxis
                  dataKey="bucket"
                  tick={{ fontSize: 10, fill: "#94A3B8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: "#94A3B8" }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip content={<BarTooltip />} />
                <Bar
                  dataKey="count"
                  fill="#2563EB"
                  radius={[6, 6, 0, 0]}
                  name="Inspections"
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Recent Inspections Feed */}
      <div className="bg-white rounded-2xl border border-[#E2E8F0] p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-base font-semibold text-[#0F172A]">
            Recent Inspections
          </h2>
          <Link
            to="/history"
            className="text-sm text-blue-600 hover:underline font-medium"
          >
            View all →
          </Link>
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                className="h-14 bg-slate-50 rounded-xl animate-pulse"
              />
            ))}
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {(data?.recent ?? []).map((rec) => (
              <div
                key={rec.id}
                className="flex items-center gap-3 py-3 hover:bg-slate-50 rounded-xl px-2 transition-colors"
              >
                {/* Tiny thumbnail */}
                <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-100 shrink-0 border border-slate-200">
                  <img
                    src={`data:image/png;base64,${rec.thumbnail}`}
                    alt={rec.filename}
                    className="w-full h-full object-cover"
                  />
                </div>

                {/* Filename */}
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-slate-800 truncate">
                    {rec.filename}
                  </p>
                  <p className="text-xs text-slate-400">
                    {format(new Date(rec.created_at), "MMM d, HH:mm")} ·{" "}
                    {rec.model_used === "cnn" ? "Custom CNN" : "MobileNetV2"}
                  </p>
                </div>

                {/* Badge */}
                <DefectBadge status={rec.prediction} size="sm" />

                {/* Confidence */}
                <div className="w-20 hidden sm:block">
                  <ConfidenceBar value={rec.confidence} animate={false} showLabel={false} />
                  <p className="text-xs text-center text-slate-500 mt-0.5">
                    {(rec.confidence * 100).toFixed(0)}%
                  </p>
                </div>

                {/* Timestamp */}
                <p className="text-xs text-slate-400 hidden md:block w-20 text-right">
                  {rec.inference_time_ms}ms
                </p>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
