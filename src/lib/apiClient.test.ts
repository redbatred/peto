import { describe, it, expect, vi, beforeEach } from 'vitest';

// Controllable fake auth stores (apiClient reads them via getState()).
const userState = {
  accessToken: 'acc',
  refreshToken: 'ref',
  user: { id: 'u1' },
  clearAuth: vi.fn(),
  setAuth: vi.fn(),
};

vi.mock('@/store/authStore', () => ({ useAuthStore: { getState: () => userState } }));
vi.mock('@/store/businessAuthStore', () => ({ useBusinessAuthStore: { getState: () => ({ accessToken: 'bacc', refreshToken: 'bref', clearAuth: vi.fn(), setAuth: vi.fn() }) } }));
vi.mock('@/lib/config', () => ({ API_BASE_URL: 'https://api.test' }));

import { api, ApiError } from './apiClient';

const res = (status: number, body?: unknown) => ({
  ok: status >= 200 && status < 300,
  status,
  json: async () => body ?? {},
});

describe('apiClient', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    userState.accessToken = 'acc';
    userState.refreshToken = 'ref';
  });

  it('returns parsed JSON on 200 and undefined on 204', async () => {
    global.fetch = vi.fn().mockResolvedValueOnce(res(200, { hi: 1 }));
    expect(await api.get('/x')).toEqual({ hi: 1 });

    global.fetch = vi.fn().mockResolvedValueOnce(res(204));
    expect(await api.delete('/x')).toBeUndefined();
  });

  it('maps a network failure to a friendly ApiError(0)', async () => {
    global.fetch = vi.fn().mockRejectedValueOnce(new TypeError('Network request failed'));
    await expect(api.get('/x')).rejects.toMatchObject({ name: 'ApiError', status: 0 });
  });

  it('silently refreshes on 401, then retries the original request', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce(res(401, { error: 'expired' }))      // original request
      .mockResolvedValueOnce(res(200, { accessToken: 'fresh' }))  // /auth/refresh
      .mockResolvedValueOnce(res(200, { ok: true }));             // retried request
    global.fetch = fetchMock;

    expect(await api.get('/pets')).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(3);
    expect(userState.setAuth).toHaveBeenCalledWith(userState.user, 'fresh', 'ref');
    // The retry carried the fresh token.
    const retryHeaders = (fetchMock.mock.calls[2][1] as RequestInit).headers as Record<string, string>;
    expect(retryHeaders.Authorization).toBe('Bearer fresh');
  });

  it('clears auth and throws when the refresh token is gone', async () => {
    userState.refreshToken = null as unknown as string;
    global.fetch = vi.fn().mockResolvedValueOnce(res(401, { error: 'expired' }));
    await expect(api.get('/pets')).rejects.toMatchObject({ status: 401 });
    expect(userState.clearAuth).toHaveBeenCalled();
  });

  it('does NOT refresh on an auth-endpoint 401 (bad credentials surface directly)', async () => {
    const fetchMock = vi.fn().mockResolvedValueOnce(res(401, { error: 'Invalid credentials' }));
    global.fetch = fetchMock;
    await expect(api.post('/auth/signin', {})).rejects.toMatchObject({ status: 401, message: 'Invalid credentials' });
    expect(fetchMock).toHaveBeenCalledTimes(1); // no refresh attempt
  });
});
