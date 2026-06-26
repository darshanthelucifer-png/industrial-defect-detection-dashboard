import PropTypes from "prop-types";

const CELL_CONFIG = [
  {
    label: "True Positive",
    abbr: "TP",
    row: 0,
    col: 0,
    bg: "bg-green-50",
    border: "border-green-300",
    text: "text-green-700",
    badge: "bg-green-600",
    description: "Correctly detected defects",
  },
  {
    label: "False Positive",
    abbr: "FP",
    row: 0,
    col: 1,
    bg: "bg-amber-50",
    border: "border-amber-300",
    text: "text-amber-700",
    badge: "bg-amber-500",
    description: "Good parts flagged as defective",
  },
  {
    label: "False Negative",
    abbr: "FN",
    row: 1,
    col: 0,
    bg: "bg-red-50",
    border: "border-red-300",
    text: "text-red-700",
    badge: "bg-red-600",
    description: "Missed defects — most critical error",
  },
  {
    label: "True Negative",
    abbr: "TN",
    row: 1,
    col: 1,
    bg: "bg-green-50",
    border: "border-green-300",
    text: "text-green-700",
    badge: "bg-green-600",
    description: "Correctly passed good parts",
  },
];

/**
 * 2×2 confusion matrix visualisation with colour-coded cells.
 * @param {number[][]} matrix - [[TP, FP], [FN, TN]]
 * @param {string} modelName
 */
export default function ConfusionMatrix({ matrix, modelName }) {
  if (!matrix || matrix.length < 2) return null;

  const total = matrix.flat().reduce((a, b) => a + b, 0);

  return (
    <div className="space-y-3">
      <p className="text-sm font-semibold text-slate-700">{modelName}</p>

      {/* Axis labels */}
      <div className="relative">
        <div className="absolute -top-6 left-1/2 -translate-x-1/2 text-xs text-slate-400 font-medium">
          Predicted
        </div>
        <div
          className="absolute -left-8 top-1/2 -translate-y-1/2 text-xs text-slate-400 font-medium"
          style={{ transform: "translateY(-50%) rotate(-90deg)" }}
        >
          Actual
        </div>

        {/* Column headers */}
        <div className="grid grid-cols-2 gap-1 mb-1 ml-16">
          <div className="text-center text-xs text-slate-500 font-medium">
            Defective
          </div>
          <div className="text-center text-xs text-slate-500 font-medium">
            Good
          </div>
        </div>

        <div className="flex gap-1">
          {/* Row headers */}
          <div className="flex flex-col gap-1 justify-around w-14">
            <div className="text-right text-xs text-slate-500 font-medium pr-1">
              Defective
            </div>
            <div className="text-right text-xs text-slate-500 font-medium pr-1">
              Good
            </div>
          </div>

          {/* 2×2 grid */}
          <div className="flex-1 grid grid-cols-2 gap-1">
            {CELL_CONFIG.map((cell) => {
              const value = matrix[cell.row][cell.col];
              const pct = ((value / total) * 100).toFixed(1);
              return (
                <div
                  key={cell.abbr}
                  className={`${cell.bg} ${cell.border} border-2 rounded-xl p-3 flex flex-col items-center justify-center min-h-[80px] group cursor-default`}
                  title={cell.description}
                >
                  <span
                    className={`text-[10px] font-bold uppercase tracking-wider px-1.5 py-0.5 rounded-md text-white ${cell.badge} mb-1.5`}
                  >
                    {cell.abbr}
                  </span>
                  <span className={`text-xl font-bold ${cell.text} tabular-nums`}>
                    {value.toLocaleString()}
                  </span>
                  <span className="text-xs text-slate-400">{pct}%</span>
                  <span className="text-[10px] text-slate-400 text-center mt-1 hidden group-hover:block">
                    {cell.description}
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Summary row */}
      <div className="grid grid-cols-2 gap-2 mt-2">
        <div className="text-center bg-slate-50 rounded-lg py-1.5 px-2">
          <p className="text-xs text-slate-500">Precision</p>
          <p className="text-sm font-bold text-slate-800">
            {matrix[0][0]
              ? ((matrix[0][0] / (matrix[0][0] + matrix[0][1])) * 100).toFixed(
                  1
                )
              : "—"}
            %
          </p>
        </div>
        <div className="text-center bg-slate-50 rounded-lg py-1.5 px-2">
          <p className="text-xs text-slate-500">Recall</p>
          <p className="text-sm font-bold text-slate-800">
            {matrix[0][0]
              ? ((matrix[0][0] / (matrix[0][0] + matrix[1][0])) * 100).toFixed(
                  1
                )
              : "—"}
            %
          </p>
        </div>
      </div>
    </div>
  );
}

ConfusionMatrix.propTypes = {
  matrix: PropTypes.arrayOf(PropTypes.arrayOf(PropTypes.number)).isRequired,
  modelName: PropTypes.string.isRequired,
};
