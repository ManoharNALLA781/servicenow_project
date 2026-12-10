export const TOKEN_KEY = 'campus-triage.token';

export function getAuthToken(): string | null {
  try {
    return window.localStorage?.getItem(TOKEN_KEY) ?? null;
  } catch {
    return null;
  }
}

export function setAuthToken(token: string | null) {
  try {
    if (token) window.localStorage?.setItem(TOKEN_KEY, token);
    else window.localStorage?.removeItem(TOKEN_KEY);
  } catch {
    // ignore storage errors
  }
}

export function hasBackendRuntime(): boolean {
  const meta = import.meta as unknown as { env?: { MODE?: string } };
  if (meta.env?.MODE === 'test') return false;
  return typeof window !== 'undefined' && typeof fetch === 'function' && Boolean(window.location?.origin) && !window.location.origin.startsWith('null') && window.location.protocol.startsWith('http');
}

export class ApiError extends Error {
  status: number;
  constructor(status: number, message: string) {
    super(message);
    this.status = status;
  }
}

export async function apiFetch<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = getAuthToken();
  const res = await fetch(path, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers || {}),
    },
  });
  const body = (await res.json().catch(() => ({}))) as T & { error?: string };
  if (!res.ok) {
    throw new ApiError(res.status, body.error || `Request failed (${res.status})`);
  }
  return body;
}
