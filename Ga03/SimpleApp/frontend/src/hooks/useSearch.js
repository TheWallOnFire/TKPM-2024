import { useState, useCallback } from 'react';
import { fetchSearchResults, fetchAutocomplete } from '../services/api';

/**
 * Custom hook: Search logic
 * Encapsulates all search-related state and API calls.
 */
export function useSearch() {
  const [results, setResults] = useState([]);
  const [metrics, setMetrics] = useState({ took: null, roundTripMs: null, total: null });
  const [isLoading, setIsLoading] = useState(false);
  const [currentQuery, setCurrentQuery] = useState('');
  const [error, setError] = useState(null);

  const search = useCallback(async (query) => {
    if (!query?.trim()) return;

    setCurrentQuery(query);
    setIsLoading(true);
    setError(null);

    const response = await fetchSearchResults(query);

    if (response.status === 'success') {
      setResults(response.data.results);
      setMetrics({
        took: response.data.took,
        roundTripMs: response.roundTripMs,
        total: response.data.total,
      });
    } else {
      setError('Không thể kết nối đến server. Vui lòng kiểm tra Elasticsearch đang chạy.');
      setResults([]);
      setMetrics({ took: null, roundTripMs: null, total: null });
    }

    setIsLoading(false);
  }, []);

  const clearSearch = useCallback(() => {
    setResults([]);
    setMetrics({ took: null, roundTripMs: null, total: null });
    setCurrentQuery('');
    setError(null);
  }, []);

  return {
    results,
    metrics,
    isLoading,
    currentQuery,
    error,
    search,
    clearSearch,
  };
}
