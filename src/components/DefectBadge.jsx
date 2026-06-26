import PropTypes from "prop-types";
import { ShieldAlert, ShieldCheck } from "lucide-react";

const SIZE_MAP = {
  sm: "text-xs px-2 py-0.5 gap-1",
  md: "text-sm px-3 py-1 gap-1.5",
  lg: "text-2xl px-5 py-2.5 gap-2 font-bold tracking-wide",
};

/**
 * Colour-coded pill badge indicating defect status.
 * @param {"defective"|"good"} status
 * @param {"sm"|"md"|"lg"} size
 */
export default function DefectBadge({ status, size = "md" }) {
  const isDefective = status === "defective";

  return (
    <span
      className={`inline-flex items-center rounded-full font-semibold ${SIZE_MAP[size]} ${
        isDefective
          ? "bg-[#FEF2F2] text-[#DC2626]"
          : "bg-[#F0FDF4] text-[#16A34A]"
      }`}
    >
      {size === "lg" ? (
        isDefective ? (
          <ShieldAlert size={24} />
        ) : (
          <ShieldCheck size={24} />
        )
      ) : isDefective ? (
        <ShieldAlert size={14} />
      ) : (
        <ShieldCheck size={14} />
      )}
      {isDefective ? "DEFECTIVE" : "GOOD"}
    </span>
  );
}

DefectBadge.propTypes = {
  status: PropTypes.oneOf(["defective", "good"]).isRequired,
  size: PropTypes.oneOf(["sm", "md", "lg"]),
};
