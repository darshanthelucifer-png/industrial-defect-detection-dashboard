import PropTypes from "prop-types";
import { useEffect, useRef, useState } from "react";

/**
 * Animated confidence progress bar.
 * Transitions from 0 to the target value on mount.
 * @param {number} value - Confidence score [0, 1]
 * @param {boolean} animate - Whether to animate on mount
 */
export default function ConfidenceBar({ value, animate = true, showLabel = true }) {
  const [width, setWidth] = useState(animate ? 0 : value * 100);
  const rafRef = useRef(null);

  useEffect(() => {
    if (!animate) {
      setWidth(value * 100);
      return;
    }
    // Small delay so the DOM is painted at 0% before animating
    const timer = setTimeout(() => {
      setWidth(value * 100);
    }, 80);
    return () => {
      clearTimeout(timer);
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
    };
  }, [value, animate]);

  const pct = value * 100;
  const colour =
    pct >= 90
      ? "#DC2626"
      : pct >= 75
      ? "#D97706"
      : "#16A34A";

  return (
    <div className="w-full">
      {showLabel && (
        <div className="flex justify-between items-center mb-1.5">
          <span className="text-xs font-medium text-slate-500">Confidence</span>
          <span
            className="text-sm font-bold tabular-nums"
            style={{ color: colour }}
          >
            {pct.toFixed(1)}%
          </span>
        </div>
      )}
      <div className="h-3 bg-slate-100 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full"
          style={{
            width: `${width}%`,
            backgroundColor: colour,
            transition: animate ? "width 0.8s ease" : "none",
          }}
        />
      </div>
    </div>
  );
}

ConfidenceBar.propTypes = {
  value: PropTypes.number.isRequired,
  animate: PropTypes.bool,
  showLabel: PropTypes.bool,
};
