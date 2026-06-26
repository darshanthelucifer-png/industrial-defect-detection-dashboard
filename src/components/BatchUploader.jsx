import PropTypes from "prop-types";
import { useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, X, FileImage, Play, Loader2 } from "lucide-react";

/**
 * Multi-file batch upload component.
 * Shows a file list with remove option and a "Run Batch" trigger.
 */
export default function BatchUploader({ onBatchRun, loading = false, modelChoice }) {
  const [files, setFiles] = useState([]);

  const onDrop = useCallback((accepted) => {
    setFiles((prev) => {
      const existing = new Set(prev.map((f) => f.name));
      const newOnes = accepted.filter((f) => !existing.has(f.name));
      return [...prev, ...newOnes];
    });
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".bmp", ".webp"] },
    multiple: true,
    disabled: loading,
  });

  function removeFile(name) {
    setFiles((prev) => prev.filter((f) => f.name !== name));
  }

  function handleRun() {
    if (files.length > 0 && !loading) {
      onBatchRun(files, modelChoice);
    }
  }

  return (
    <div className="space-y-3">
      {/* Drop zone */}
      <div
        {...getRootProps()}
        className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-all duration-200 ${
          isDragActive
            ? "border-blue-500 bg-blue-50"
            : "border-slate-300 bg-slate-50 hover:border-slate-400"
        } ${loading ? "opacity-50 cursor-not-allowed" : ""}`}
      >
        <input {...getInputProps()} />
        <Upload size={20} className="mx-auto text-slate-400 mb-1" />
        <p className="text-xs text-slate-500">
          {isDragActive ? "Drop files here…" : "Drop multiple images or click"}
        </p>
      </div>

      {/* File list */}
      {files.length > 0 && (
        <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1">
          {files.map((f) => (
            <div
              key={f.name}
              className="flex items-center gap-2 bg-white border border-slate-200 rounded-lg px-3 py-2 text-sm"
            >
              <FileImage size={14} className="text-slate-400 shrink-0" />
              <span className="flex-1 truncate text-slate-700 text-xs">
                {f.name}
              </span>
              <span className="text-xs text-slate-400 shrink-0">
                {(f.size / 1024).toFixed(0)} KB
              </span>
              <button
                onClick={() => removeFile(f.name)}
                disabled={loading}
                className="text-slate-400 hover:text-red-500 transition-colors disabled:opacity-50"
              >
                <X size={14} />
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Run button */}
      <button
        onClick={handleRun}
        disabled={files.length === 0 || loading}
        className="w-full flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0F172A] text-white text-sm font-semibold disabled:opacity-50 disabled:cursor-not-allowed hover:bg-slate-800 transition-colors"
      >
        {loading ? (
          <>
            <Loader2 size={16} className="animate-spin" />
            Processing {files.length} image{files.length !== 1 ? "s" : ""}…
          </>
        ) : (
          <>
            <Play size={16} />
            Run Batch ({files.length} image{files.length !== 1 ? "s" : ""})
          </>
        )}
      </button>
    </div>
  );
}

BatchUploader.propTypes = {
  onBatchRun: PropTypes.func.isRequired,
  loading: PropTypes.bool,
  modelChoice: PropTypes.string,
};
