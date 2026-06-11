import { useCallback, useEffect, useRef, useState } from 'react';

const TOKEN_KEY = 'peto-admin-token';

export const tokenStore = {
  get: () => localStorage.getItem(TOKEN_KEY),
  set: (t: string) => localStorage.setItem(TOKEN_KEY, t),
  clear: () => localStorage.removeItem(TOKEN_KEY),
};

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

/** Fires when any request returns 401 so the app can drop to the login page. */
export const onUnauthorized: { handler: () => void } = { handler: () => {} };

export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenStore.get();
  const res = await fetch(`/api/admin${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...init?.headers,
    },
  });
  if (res.status === 401) {
    tokenStore.clear();
    onUnauthorized.handler();
    throw new ApiError(401, 'Session expired');
  }
  if (!res.ok) {
    let message = `Request failed (${res.status})`;
    try {
      const body = await res.json();
      message = body.error ?? body.message ?? message;
    } catch { /* keep default */ }
    throw new ApiError(res.status, message);
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

interface UseApiOptions {
  /** Re-fetch interval in ms (0 = no polling). Pauses while the tab is hidden. */
  refreshMs?: number;
}

/** Minimal data hook: fetch on mount/path change, optional background polling. */
export function useApi<T>(path: string | null, opts: UseApiOptions = {}) {
  const { refreshMs = 0 } = opts;
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(path));
  const pathRef = useRef(path);
  pathRef.current = path;

  const load = useCallback(async (silent = false) => {
    const p = pathRef.current;
    if (!p) return;
    if (!silent) setLoading(true);
    try {
      const result = await api<T>(p);
      if (pathRef.current === p) {
        setData(result);
        setError(null);
      }
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      if (pathRef.current === p) setError((err as Error).message);
    } finally {
      if (pathRef.current === p) setLoading(false);
    }
  }, []);

  useEffect(() => {
    setData(null);
    setError(null);
    void load();
  }, [path, load]);

  useEffect(() => {
    if (!refreshMs || !path) return;
    const tick = () => { if (!document.hidden) void load(true); };
    const id = setInterval(tick, refreshMs);
    return () => clearInterval(id);
  }, [refreshMs, path, load]);

  return { data, error, loading, refetch: () => load(true) };
}
