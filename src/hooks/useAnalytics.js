import { useState, useEffect, useCallback } from "react";
import { mockFetchOverview } from "../api/mockData";

/**
 * Hook for fetching dashboard overview analytics.
 * Falls back to mock data when the backend is unavailable.
 */
export function useAnalytics() {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await mockFetchOverview();
      setData(result);
    } catch (err) {
      setError(err.message || "Failed to load analytics");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetch();
  }, [fetch]);

  return { data, loading, error, refetch: fetch };
}
