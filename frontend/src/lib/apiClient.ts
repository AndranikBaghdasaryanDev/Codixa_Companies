/**
 * The single entry point for every API call (§60). No component calls `fetch`
 * directly, so auth, refresh and error shape are handled in exactly one place.
 */

const BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/api/v1';

export interface ApiEnvelope<T> {
  success: true;
  data: T;
  message: string;
  meta?: PaginationMeta;
}

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface ApiErrorBody {
  success: false;
  error: { code: string; message: string; details?: unknown };
}

export class ApiError extends Error {
  readonly code: string;
  readonly status: number;
  readonly details: unknown;

  constructor(status: number, body: ApiErrorBody['error']) {
    super(body.message);
    this.name = 'ApiError';
    this.status = status;
    this.code = body.code;
    this.details = body.details ?? null;
  }
}

/**
 * The access token lives in memory only. Persisting it to localStorage would
 * make it readable by any injected script; the long-lived refresh token is an
 * httpOnly cookie the browser attaches automatically (§54).
 */
let accessToken: string | null = null;
let refreshPromise: Promise<boolean> | null = null;

export function setAccessToken(token: string | null): void {
  accessToken = token;
}

export function getAccessToken(): string | null {
  return accessToken;
}

/**
 * Fired when a request comes back 401 and the refresh that followed also
 * failed — the session is gone mid-browse. `AuthProvider` listens and flips to
 * `anonymous`, which is what actually sends the user to `/login`.
 */
let onSessionExpired: (() => void) | null = null;

export function setOnSessionExpired(handler: (() => void) | null): void {
  onSessionExpired = handler;
}

async function rawRequest(path: string, init: RequestInit): Promise<Response> {
  return fetch(`${BASE_URL}${path}`, {
    ...init,
    credentials: 'include',
    headers: {
      ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...init.headers,
    },
  });
}

/**
 * Refreshes the session. Concurrent 401s share one in-flight request so a page
 * with six queries does not fire six refreshes and rotate the token six times.
 */
export async function refreshSession(): Promise<boolean> {
  refreshPromise ??= (async () => {
    try {
      const response = await fetch(`${BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
      });
      if (!response.ok) {
        accessToken = null;
        return false;
      }
      const body = (await response.json()) as ApiEnvelope<{ accessToken: string }>;
      accessToken = body.data.accessToken;
      return true;
    } catch {
      accessToken = null;
      return false;
    } finally {
      // Cleared on the next tick so callers awaiting this promise all see it.
      queueMicrotask(() => {
        refreshPromise = null;
      });
    }
  })();

  return refreshPromise;
}

async function request<T>(
  path: string,
  init: RequestInit = {},
  retryOnAuthFailure = true,
): Promise<ApiEnvelope<T>> {
  let response = await rawRequest(path, init);

  if (response.status === 401 && retryOnAuthFailure && !path.startsWith('/auth/')) {
    const refreshed = await refreshSession();
    if (refreshed) response = await rawRequest(path, init);
    else onSessionExpired?.();
  }

  if (response.status === 204) {
    return { success: true, data: null as T, message: 'No content' };
  }

  const body = (await response.json().catch(() => null)) as ApiEnvelope<T> | ApiErrorBody | null;

  if (!response.ok || !body || body.success === false) {
    const error = body && body.success === false
      ? body.error
      : { code: 'NETWORK_ERROR', message: `Request failed (${response.status})` };
    throw new ApiError(response.status, error);
  }

  return body;
}

function withQuery(path: string, params?: Record<string, unknown>): string {
  if (!params) return path;
  const search = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value === undefined || value === null || value === '') continue;
    if (Array.isArray(value)) {
      if (value.length > 0) search.set(key, value.join(','));
    } else {
      search.set(key, String(value));
    }
  }
  const query = search.toString();
  return query ? `${path}?${query}` : path;
}

export const api = {
  get: <T>(path: string, params?: Record<string, unknown>) =>
    request<T>(withQuery(path, params), { method: 'GET' }),
  post: <T>(path: string, body?: unknown) =>
    request<T>(path, { method: 'POST', body: body === undefined ? undefined : JSON.stringify(body) }),
  patch: <T>(path: string, body: unknown) =>
    request<T>(path, { method: 'PATCH', body: JSON.stringify(body) }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};
