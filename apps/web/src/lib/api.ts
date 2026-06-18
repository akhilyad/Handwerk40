/**
 * Browser API client. The dashboard talks to the same origin; Next rewrites
 * `/api/v1/*` to the API process, so httpOnly cookies flow without CORS. We use
 * the access token (returned in the login/signup body) as a Bearer header for
 * determinism, and rely on the path-scoped httpOnly refresh cookie to mint a new
 * one on 401 — transparently, single-flight, with one retry of the original
 * request. All error envelopes are `{ error: { code, message, details? } }`.
 */

const BASE = '/api/v1';
const TOKEN_KEY = 'h40_access_token';

let memoryToken: string | null = null;
let hydrated = false;

function hydrate(): void {
  if (hydrated || typeof window === 'undefined') return;
  try {
    memoryToken = window.localStorage.getItem(TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  hydrated = true;
}

export function getAccessToken(): string | null {
  hydrate();
  return memoryToken;
}

export function setAccessToken(token: string | null): void {
  memoryToken = token;
  hydrated = true;
  if (typeof window === 'undefined') return;
  try {
    if (token) window.localStorage.setItem(TOKEN_KEY, token);
    else window.localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode) — memory token still works */
  }
}

export interface ApiErrorBody {
  code: string;
  message: string;
  details?: unknown;
}

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/** Raised when refresh fails — the AuthProvider listens for this to log out. */
export class SessionExpiredError extends ApiError {
  constructor() {
    super(401, 'SESSION_EXPIRED', 'Sitzung abgelaufen — bitte erneut anmelden.');
    this.name = 'SessionExpiredError';
  }
}

type Query = Record<string, string | number | boolean | undefined | null>;

interface RequestOptions {
  body?: unknown;
  query?: Query;
  signal?: AbortSignal;
  /** Skip the automatic 401→refresh→retry (used by the refresh call itself). */
  noRetry?: boolean;
}

function buildUrl(path: string, query?: Query): string {
  const url = `${BASE}${path}`;
  if (!query) return url;
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(query)) {
    if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
  }
  const s = qs.toString();
  return s ? `${url}?${s}` : url;
}

async function parseError(res: Response): Promise<ApiError> {
  let code = 'ERROR';
  let message = `Fehler ${res.status}`;
  let details: unknown;
  try {
    const data = (await res.json()) as { error?: ApiErrorBody };
    if (data?.error) {
      code = data.error.code ?? code;
      message = data.error.message ?? message;
      details = data.error.details;
    }
  } catch {
    /* non-JSON error body */
  }
  return new ApiError(res.status, code, message, details);
}

// --- single-flight refresh --------------------------------------------------

let refreshInFlight: Promise<string | null> | null = null;

async function doRefresh(): Promise<string | null> {
  try {
    const res = await fetch(`${BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { accessToken?: string };
    if (data?.accessToken) {
      setAccessToken(data.accessToken);
      return data.accessToken;
    }
    return null;
  } catch {
    return null;
  }
}

function refreshToken(): Promise<string | null> {
  if (!refreshInFlight) {
    refreshInFlight = doRefresh().finally(() => {
      refreshInFlight = null;
    });
  }
  return refreshInFlight;
}

async function request<T>(method: string, path: string, opts: RequestOptions = {}): Promise<T> {
  hydrate();
  const headers: Record<string, string> = { Accept: 'application/json' };
  if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
  let payload: BodyInit | undefined;
  if (opts.body !== undefined) {
    headers['Content-Type'] = 'application/json';
    payload = JSON.stringify(opts.body);
  }

  const res = await fetch(buildUrl(path, opts.query), {
    method,
    headers,
    body: payload,
    credentials: 'include',
    signal: opts.signal,
  });

  if (res.status === 401 && !opts.noRetry) {
    const fresh = await refreshToken();
    if (fresh) {
      const retryHeaders = { ...headers, Authorization: `Bearer ${fresh}` };
      const retry = await fetch(buildUrl(path, opts.query), {
        method,
        headers: retryHeaders,
        body: payload,
        credentials: 'include',
        signal: opts.signal,
      });
      if (!retry.ok) throw await parseError(retry);
      return readBody<T>(retry);
    }
    setAccessToken(null);
    throw new SessionExpiredError();
  }

  if (!res.ok) throw await parseError(res);
  return readBody<T>(res);
}

async function readBody<T>(res: Response): Promise<T> {
  if (res.status === 204) return undefined as T;
  const text = await res.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal) =>
    request<T>('GET', path, { query, signal }),
  post: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>('POST', path, { body, signal }),
  patch: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>('PATCH', path, { body, signal }),
  put: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>('PUT', path, { body, signal }),
  del: <T>(path: string, body?: unknown, signal?: AbortSignal) =>
    request<T>('DELETE', path, { body, signal }),
  raw: request,
};

/** Absolute path for a same-origin API resource (signed file links, etc.). */
export function apiPath(path: string): string {
  return `${BASE}${path}`;
}

/**
 * Fetch an authenticated resource as a Blob and trigger a browser download.
 * Used for the DSGVO data export (which requires the access token).
 */
export async function downloadAuthed(path: string, filename: string): Promise<void> {
  hydrate();
  const headers: Record<string, string> = {};
  if (memoryToken) headers.Authorization = `Bearer ${memoryToken}`;
  let res = await fetch(apiPath(path), { headers, credentials: 'include' });
  if (res.status === 401) {
    const fresh = await refreshToken();
    if (!fresh) {
      setAccessToken(null);
      throw new SessionExpiredError();
    }
    res = await fetch(apiPath(path), {
      headers: { Authorization: `Bearer ${fresh}` },
      credentials: 'include',
    });
  }
  if (!res.ok) throw await parseError(res);
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/** Human-friendly message extractor for catch blocks. */
export function errorMessage(err: unknown): string {
  if (err instanceof ApiError) return err.message;
  if (err instanceof Error) return err.message;
  return 'Unerwarteter Fehler.';
}
