import Constants from 'expo-constants';
import { clearSession, getAccessToken, getRefreshToken, setSession } from './session';

export const API =
  process.env.EXPO_PUBLIC_API_URL ??
  (Constants.expoConfig?.extra?.apiUrl as string | undefined) ??
  'http://localhost:4000/api/v1';

let refreshInflight: Promise<boolean> | null = null;

function apiMessage(payload: unknown, fallback: string) {
  if (!payload || typeof payload !== 'object' || !('message' in payload)) return fallback;
  const message = (payload as { message?: unknown }).message;
  if (typeof message === 'string') return message;
  if (Array.isArray(message) && typeof message[0] === 'string') return message[0];
  return fallback;
}

async function refreshSession() {
  const refreshToken = getRefreshToken();
  if (!refreshToken) return false;
  const res = await fetch(`${API}/auth/refresh`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ refreshToken }),
  });
  if (!res.ok) {
    clearSession();
    return false;
  }
  const data = (await res.json()) as { accessToken?: string; refreshToken?: string };
  if (!data.accessToken || !data.refreshToken) {
    clearSession();
    return false;
  }
  setSession({ accessToken: data.accessToken, refreshToken: data.refreshToken });
  return true;
}

async function ensureRefresh() {
  if (!refreshInflight) {
    refreshInflight = refreshSession().finally(() => {
      refreshInflight = null;
    });
  }
  return refreshInflight;
}

export async function api<T>(path: string, token?: string, init?: RequestInit, retried = false): Promise<T> {
  const bearer = token ?? getAccessToken();
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(bearer ? { Authorization: `Bearer ${bearer}` } : {}),
      ...(init?.headers ?? {}),
    },
  });
  if (res.status === 401 && !retried && !path.startsWith('/auth/')) {
    const ok = await ensureRefresh();
    if (ok) return api<T>(path, undefined, init, true);
  }
  if (!res.ok) {
    const payload = await res.json().catch(() => null);
    throw new Error(apiMessage(payload, 'Request failed'));
  }
  if (res.status === 204) return undefined as T;
  return res.json() as Promise<T>;
}

export function catalogItems<T>(payload: unknown): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === 'object' && Array.isArray((payload as { items?: T[] }).items)) {
    return (payload as { items: T[] }).items;
  }
  return [];
}

export function mediaUrl(src?: string | null) {
  if (!src) return undefined;
  if (/^https?:\/\//i.test(src)) return src;
  const origin = API.replace(/\/api\/v1\/?$/, '');
  return `${origin}${src.startsWith('/') ? src : `/${src}`}`;
}

export function formatEur(cents: number) {
  return `€${(cents / 100).toFixed(2)}`;
}
