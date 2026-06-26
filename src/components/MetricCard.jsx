import PropTypes from "prop-types";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";

/**
 * KPI metric card with icon, value, label, and optional trend indicator.
 */
export default function MetricCard({
  label,
  value,
  subValue,
  icon: Icon,
  iconColor = "text-blue-600",
  iconBg = "bg-blue-50",
  trend,
  trendLabel,
  loading = false,
}) {
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;
  const trendColor =
    trend === "up"
      ? "text-green-600"
      : trend === "down"
      ? "text-red-600"
      : "text-slate-500";

  return (
    <div className="bg-white rounded-2xl border border-[#E2E8F0] p-5 flex flex-col gap-4 hover:shadow-md transition-shadow duration-200">
      <div className="flex items-start justify-between">
        <div className={`w-10 h-10 rounded-xl ${iconBg} flex items-center justify-center`}>
          {Icon && <Icon size={20} className={iconColor} />}
        </div>
        {trend && (
          <div className={`flex items-center gap-1 text-xs font-medium ${trendColor}`}>
            <TrendIcon size={14} />
            {trendLabel}
          </div>
        )}
      </div>

      {loading ? (
        <div className="space-y-2 animate-pulse">
          <div className="h-7 bg-slate-100 rounded-lg w-24" />
          <div className="h-4 bg-slate-100 rounded w-32" />
        </div>
      ) : (
        <div>
          <p className="text-2xl font-bold text-[#0F172A] tabular-nums">{value}</p>
          <p className="text-sm text-[#475569] mt-0.5">{label}</p>
          {subValue && (
            <p className="text-xs text-[#94A3B8] mt-1">{subValue}</p>
          )}
        </div>
      )}
    </div>
  );
}

MetricCard.propTypes = {
  label: PropTypes.string.isRequired,
  value: PropTypes.oneOfType([PropTypes.string, PropTypes.number]),
  subValue: PropTypes.string,
  icon: PropTypes.elementType,
  iconColor: PropTypes.string,
  iconBg: PropTypes.string,
  trend: PropTypes.oneOf(["up", "down", "flat"]),
  trendLabel: PropTypes.string,
  loading: PropTypes.bool,
};
