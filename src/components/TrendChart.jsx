import PropTypes from "prop-types";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ReferenceLine,
  ResponsiveContainer,
  Legend,
} from "recharts";

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload || !payload.length) return null;
  return (
    <div className="bg-white border border-slate-200 rounded-xl shadow-lg p-3 text-sm">
      <p className="font-semibold text-slate-700 mb-1">{label}</p>
      {payload.map((p) => (
        <div key={p.name} className="flex items-center gap-2">
          <div
            className="w-2 h-2 rounded-full"
            style={{ backgroundColor: p.color }}
          />
          <span className="text-slate-500">{p.name}:</span>
          <span className="font-bold text-slate-800">
            {p.value}%
          </span>
        </div>
      ))}
      <p className="text-xs text-slate-400 mt-1">
        Total: {payload[0]?.payload?.total ?? "—"} parts
      </p>
    </div>
  );
};

CustomTooltip.propTypes = {
  active: PropTypes.bool,
  payload: PropTypes.array,
  label: PropTypes.string,
};

/**
 * Defect rate trend line chart for the last 14 days.
 * Includes a red dashed threshold reference line at 5%.
 */
export default function TrendChart({ data, loading = false }) {
  if (loading) {
    return (
      <div className="h-64 bg-slate-50 rounded-xl animate-pulse flex items-center justify-center">
        <p className="text-slate-400 text-sm">Loading trend data…</p>
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={260}>
      <LineChart
        data={data}
        margin={{ top: 8, right: 16, left: -8, bottom: 0 }}
      >
        <CartesianGrid strokeDasharray="3 3" stroke="#F1F5F9" />
        <XAxis
          dataKey="date"
          tick={{ fontSize: 11, fill: "#94A3B8" }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tick={{ fontSize: 11, fill: "#94A3B8" }}
          axisLine={false}
          tickLine={false}
          tickFormatter={(v) => `${v}%`}
          domain={[0, "auto"]}
        />
        <Tooltip content={<CustomTooltip />} />
        <Legend
          iconType="circle"
          iconSize={8}
          wrapperStyle={{ fontSize: 12, color: "#475569" }}
        />
        <ReferenceLine
          y={5}
          stroke="#DC2626"
          strokeDasharray="6 3"
          strokeWidth={1.5}
          label={{
            value: "5% threshold",
            position: "insideTopRight",
            fontSize: 10,
            fill: "#DC2626",
          }}
        />
        <Line
          type="monotone"
          dataKey="defect_rate"
          name="Defect Rate"
          stroke="#2563EB"
          strokeWidth={2.5}
          dot={{ r: 3, fill: "#2563EB", strokeWidth: 0 }}
          activeDot={{ r: 5, strokeWidth: 0 }}
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

TrendChart.propTypes = {
  data: PropTypes.arrayOf(
    PropTypes.shape({
      date: PropTypes.string,
      defect_rate: PropTypes.number,
      total: PropTypes.number,
    })
  ),
  loading: PropTypes.bool,
};
