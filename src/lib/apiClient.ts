/**
 * Typed base API client used by every feature.
 * Reads auth tokens from authStore (outside React - no hooks used here).
 * Automatically retries once after a silent token refresh on 401.
 */
import { z } from 'zod';
import { API_BASE_URL } from './config';
import { getRequestLocale } from './localeRef';
import { useAuthStore } from '@/store/authStore';
import { useBusinessAuthStore } from '@/store/businessAuthStore';
import type { BusinessAuthResponse } from '@/types';

// ---------- Error ----------

export class ApiError extends Error {
  constructor(
    message: string,
    public readonly status: number,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

const serverErrorSchema = z.union([
  z.object({ error: z.string() }),
  z.object({ message: z.string() }),
]);

// Shape returned by the server's Zod validation handler.
const validationErrorSchema = z.object({
  error: z.literal('ValidationError'),
  issues: z.object({
    formErrors: z.array(z.string()).optional(),
    fieldErrors: z.record(z.array(z.string())).optional(),
  }),
});

async function parseErrorMessage(res: Response): Promise<string> {
  try {
    const json: unknown = await res.json();

    // Validation errors carry per-field detail; surface the first concrete issue
    // (e.g. "Website: Invalid url") instead of the opaque "ValidationError".
    const validation = validationErrorSchema.safeParse(json);
    if (validation.success) {
      const { fieldErrors = {}, formErrors = [] } = validation.data.issues;
      const fieldMsg = Object.entries(fieldErrors)
        .map(([field, msgs]) => `${field}: ${msgs[0]}`)
        .join('\n');
      const msg = [fieldMsg, ...formErrors].filter(Boolean).join('\n');
      if (msg) return msg;
    }

    const parsed = serverErrorSchema.safeParse(json);
    if (parsed.success) {
      return 'error' in parsed.data ? parsed.data.error : parsed.data.message;
    }
  } catch {
    // ignore parse failures
  }
  return 'Something went wrong. Please try again.';
}

// ---------- Core fetch ----------

/** Which credential store / refresh endpoint a request is bound to. */
type AuthContext = 'user' | 'business';

interface RequestOptions {
  endpoint: string;
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE';
  body?: unknown;
  token?: string;
  /** Credential context used for the silent 401 refresh. Defaults to 'user'. */
  authContext?: AuthContext;
  /** Internal flag - prevents infinite retry loop */
  _isRetry?: boolean;
}

/**
 * Attempts a silent token refresh for the given auth context.
 * Returns the fresh access token on success, or null if the session is gone.
 * Side-effect: updates (or clears) the relevant auth store.
 */
async function attemptRefresh(context: AuthContext): Promise<string | null> {
  if (context === 'business') {
    const { refreshToken, clearAuth, setAuth } = useBusinessAuthStore.getState();
    if (!refreshToken) {
      clearAuth();
      return null;
    }
    const res = await fetch(`${API_BASE_URL}/business/auth/refresh`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ refreshToken }),
    });
    if (!res.ok) {
      clearAuth();
      return null;
    }
    const data = (await res.json()) as BusinessAuthResponse;
    setAuth(data);
    return data.accessToken;
  }

  const { refreshToken, clearAuth } = useAuthStore.getState();
  if (!refreshToken) {
    clearAuth();
    return null;
  }
  const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    clearAuth();
    return null;
  }
  const { accessToken } = (await res.json()) as { accessToken: string };
  const { user, setAuth } = useAuthStore.getState();
  setAuth(user!, accessToken, refreshToken);
  return accessToken;
}

/**
 * Auth endpoints (login / register / refresh) must never go through the silent
 * token-refresh path: a 401 there means bad credentials or a dead refresh
 * token, not an expired access token. Running the interceptor would both
 * trigger a pointless refresh and mask the real error behind "Session expired".
 */
function isAuthEndpoint(endpoint: string): boolean {
  return endpoint.startsWith('/auth/') || endpoint.startsWith('/business/auth/');
}

async function doFetch<T>(options: RequestOptions): Promise<T> {
  const { endpoint, method, body, token, authContext = 'user', _isRetry = false } = options;

  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  // Carry the app language so the backend can localize transactional emails
  // (verification, password reset) for both consumers and businesses.
  headers['Accept-Language'] = getRequestLocale();

  let res: Response;
  try {
    res = await fetch(`${API_BASE_URL}${endpoint}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    // Network unreachable / DNS / timeout: surface a friendly, retryable error
    // (status 0) instead of a raw "Network request failed". Lets screens show a
    // proper error state rather than masking an outage as an empty result.
    throw new ApiError('No connection. Check your internet and try again.', 0);
  }

  if (res.ok) {
    if (res.status === 204) return undefined as T;
    return res.json() as Promise<T>;
  }

  // --- Silent token refresh on 401 (skipped for auth endpoints) ---
  if (res.status === 401 && !_isRetry && !isAuthEndpoint(endpoint)) {
    const newToken = await attemptRefresh(authContext);
    if (!newToken) {
      throw new ApiError('Session expired. Please sign in again.', 401);
    }
    return doFetch<T>({ ...options, token: newToken, _isRetry: true });
  }

  const message = await parseErrorMessage(res);
  throw new ApiError(message, res.status);
}

// ---------- Public API ----------

export async function apiRequest<T>(
  options: Omit<RequestOptions, 'token' | '_isRetry'>,
): Promise<T> {
  const { accessToken } = useAuthStore.getState();
  return doFetch<T>({ ...options, token: accessToken ?? undefined });
}

export const api = {
  get: <T>(endpoint: string) =>
    apiRequest<T>({ endpoint, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>({ endpoint, method: 'POST', body }),

  patch: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>({ endpoint, method: 'PATCH', body }),

  put: <T>(endpoint: string, body?: unknown) =>
    apiRequest<T>({ endpoint, method: 'PUT', body }),

  delete: <T>(endpoint: string) =>
    apiRequest<T>({ endpoint, method: 'DELETE' }),
};

// ---------- Business API (uses business token + silent refresh) ----------

export async function bizRequest<T>(
  options: Omit<RequestOptions, 'token' | 'authContext' | '_isRetry'>,
): Promise<T> {
  const { accessToken } = useBusinessAuthStore.getState();
  return doFetch<T>({ ...options, token: accessToken ?? undefined, authContext: 'business' });
}

export const bizApi = {
  get: <T>(endpoint: string) =>
    bizRequest<T>({ endpoint, method: 'GET' }),

  post: <T>(endpoint: string, body?: unknown) =>
    bizRequest<T>({ endpoint, method: 'POST', body }),

  patch: <T>(endpoint: string, body?: unknown) =>
    bizRequest<T>({ endpoint, method: 'PATCH', body }),

  delete: <T>(endpoint: string) =>
    bizRequest<T>({ endpoint, method: 'DELETE' }),
};
