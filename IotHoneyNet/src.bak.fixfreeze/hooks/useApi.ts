/**
 * Generic API hook for data fetching with loading/error states
 */

import { useState, useEffect, useCallback } from 'react';

interface UseApiOptions<T> {
  fetchFn: () => Promise<{ success: boolean; data: T }>;
  dependencies?: any[];
  autoFetch?: boolean;
}

export const useApi = <T,>({ fetchFn, dependencies = [], autoFetch = true }: UseApiOptions<T>) => {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(autoFetch);
  const [error, setError] = useState<string | null>(null);

  const fetch = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetchFn();
      if (response.success) {
        setData(response.data);
      } else {
        throw new Error('API request failed');
      }
    } catch (err) {
      console.error('API Error:', err);
      setError(err instanceof Error ? err.message : 'An error occurred');
    } finally {
      setLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    if (autoFetch) {
      fetch();
    }
  }, [autoFetch, ...dependencies]);

  return { data, loading, error, refetch: fetch };
};
