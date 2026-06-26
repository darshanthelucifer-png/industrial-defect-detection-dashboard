import PropTypes from "prop-types";
import { useState } from "react";
import { Eye, Thermometer, Layers, MapPin } from "lucide-react";

const VIEWS = ["original", "heatmap", "overlay"];
const VIEW_LABELS = {
  original: "Original",
  heatmap: "Grad-CAM",
  overlay: "Overlay",
};
const VIEW_ICONS = {
  original: Eye,
  heatmap: Thermometer,
  overlay: Layers,
};

/**
 * Dual-pane image viewer for original and Grad-CAM heatmap images.
 * Supports toggle between Original / Heatmap / Overlay views.
 *
 * @param {string} originalSrc - Data URL or URL of the original image
 * @param {string} heatmapBase64 - Base64-encoded Grad-CAM overlay PNG
 * @param {{x:number,y:number,intensity:number}[]} hotspots - Top hotspot coordinates
 */
export default function GradCamViewer({ originalSrc, heatmapBase64, hotspots = [] }) {
  const [view, setView] = useState("overlay");

  const heatmapSrc = heatmapBase64
    ? `data:image/png;base64,${heatmapBase64}`
    : null;

  // Determine which image to show
  const displaySrc =
    view === "original"
      ? originalSrc
      : view === "heatmap"
      ? heatmapSrc
      : null; // overlay handled separately

  return (
    <div className="space-y-3">
      {/* Toggle buttons */}
      <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
        {VIEWS.map((v) => {
          const Icon = VIEW_ICONS[v];
          return (
            <button
              key={v}
              onClick={() => setView(v)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                view === v
                  ? "bg-white text-[#0F172A] shadow-sm"
                  : "text-slate-500 hover:text-slate-700"
              }`}
            >
              <Icon size={14} />
              {VIEW_LABELS[v]}
            </button>
          );
        })}
      </div>

      {/* Image display */}
      <div className="relative w-full aspect-square rounded-xl overflow-hidden bg-slate-900 border border-slate-200">
        {/* Base image */}
        {originalSrc && (
          <img
            src={originalSrc}
            alt="Original part"
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-300 ${
              view === "original" ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        {/* Heatmap-only view */}
        {heatmapSrc && (
          <img
            src={heatmapSrc}
            alt="Grad-CAM heatmap"
            className={`absolute inset-0 w-full h-full object-contain transition-opacity duration-300 ${
              view === "heatmap" ? "opacity-100" : "opacity-0"
            }`}
          />
        )}

        {/* Overlay: original + heatmap blended */}
        {view === "overlay" && (
          <div className="absolute inset-0 w-full h-full">
            {originalSrc && (
              <img
                src={originalSrc}
                alt="Original"
                className="absolute inset-0 w-full h-full object-contain"
              />
            )}
            {heatmapSrc && (
              <img
                src={heatmapSrc}
                alt="Heatmap overlay"
                className="absolute inset-0 w-full h-full object-contain"
                style={{ mixBlendMode: "multiply", opacity: 0.7 }}
              />
            )}
          </div>
        )}

        {/* Hotspot markers — shown on overlay and heatmap views */}
        {view !== "original" &&
          hotspots.slice(0, 3).map((hs, i) => {
            // Convert 224×224 coord space to percentage of container
            const leftPct = ((hs.x / 224) * 100).toFixed(1);
            const topPct = ((hs.y / 224) * 100).toFixed(1);
            return (
              <div
                key={i}
                className="absolute flex items-center justify-center w-6 h-6 rounded-full bg-white/90 text-xs font-bold text-slate-800 border-2 border-blue-500 shadow-lg transform -translate-x-1/2 -translate-y-1/2"
                style={{ left: `${leftPct}%`, top: `${topPct}%` }}
                title={`Hotspot ${i + 1}: intensity ${(hs.intensity * 100).toFixed(0)}%`}
              >
                {i + 1}
              </div>
            );
          })}

        {/* No image fallback */}
        {!originalSrc && !heatmapSrc && (
          <div className="absolute inset-0 flex items-center justify-center">
            <p className="text-slate-500 text-sm">No image available</p>
          </div>
        )}
      </div>

      {/* Hotspot legend */}
      {hotspots.length > 0 && view !== "original" && (
        <div className="space-y-1.5">
          <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider flex items-center gap-1.5">
            <MapPin size={12} />
            High Activation Zones
          </p>
          <div className="flex flex-wrap gap-2">
            {hotspots.slice(0, 3).map((hs, i) => (
              <div
                key={i}
                className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs"
              >
                <span className="w-4 h-4 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-[10px]">
                  {i + 1}
                </span>
                <span className="text-slate-600">
                  ({hs.x}, {hs.y})
                </span>
                <span className="font-semibold text-slate-800">
                  {(hs.intensity * 100).toFixed(0)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

GradCamViewer.propTypes = {
  originalSrc: PropTypes.string,
  heatmapBase64: PropTypes.string,
  hotspots: PropTypes.arrayOf(
    PropTypes.shape({
      x: PropTypes.number,
      y: PropTypes.number,
      intensity: PropTypes.number,
    })
  ),
};
