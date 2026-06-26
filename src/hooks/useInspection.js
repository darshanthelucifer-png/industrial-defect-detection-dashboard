import { useState, useCallback } from "react";
import { mockInspectSingle, mockInspectBatch } from "../api/mockData";

/**
 * Hook for running single and batch defect inspections.
 * Manages loading, error, and result state.
 */
export function useInspection() {
  const [result, setResult] = useState(null);
  const [batchResult, setBatchResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const inspectSingle = useCallback(async (file, modelChoice) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setBatchResult(null);
    try {
      const data = await mockInspectSingle(file, modelChoice);
      setResult(data);
      return data;
    } catch (err) {
      setError(err.message || "Inspection failed");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const inspectBatch = useCallback(async (files, modelChoice) => {
    setLoading(true);
    setError(null);
    setResult(null);
    setBatchResult(null);
    try {
      const data = await mockInspectBatch(files, modelChoice);
      setBatchResult(data);
      return data;
    } catch (err) {
      setError(err.message || "Batch inspection failed");
      return null;
    } finally {
      setLoading(false);
    }
  }, []);

  const reset = useCallback(() => {
    setResult(null);
    setBatchResult(null);
    setError(null);
    setLoading(false);
  }, []);

  return { result, batchResult, loading, error, inspectSingle, inspectBatch, reset };
}
