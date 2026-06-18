'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { errorMessage, SessionExpiredError } from './api';

interface ResourceState<T> {
  data: T | null;
  loading: boolean;
  error: string | null;
  reload: () => Promise<void>;
  setData: (next: T | null) => void;
}

/**
 * Minimal data-fetching hook: runs `fetcher` on mount and whenever `deps`
 * change, tracking loading/error. `SessionExpiredError` is swallowed (the
 * AuthProvider/api layer already redirects to login), so pages never flash a
 * scary error mid-logout. The caller controls invalidation via `deps`.
 */
export function useResource<T>(fetcher: () => Promise<T>, deps: unknown[] = []): ResourceState<T> {
  const [data, setData] = useState<T | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const fetcherRef = useRef(fetcher);
  fetcherRef.current = fetcher;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetcherRef.current();
      setData(result);
    } catch (err) {
      if (!(err instanceof SessionExpiredError)) setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    void load();
  }, [load]);

  return { data, loading, error, reload: load, setData };
}
