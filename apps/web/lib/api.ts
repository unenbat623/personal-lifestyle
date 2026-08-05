const API_BASE =
  process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000/api/v1";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface UserOut {
  id: string;
  email: string;
  name: string | null;
  timezone: string;
  language: string;
}

// MVP starter keeps tokens in localStorage; move the refresh token to an
// httpOnly cookie before production (see docs/security).
const ACCESS_KEY = "lifeos_access_token";
const REFRESH_KEY = "lifeos_refresh_token";

export function saveTokens(tokens: TokenPair) {
  localStorage.setItem(ACCESS_KEY, tokens.access_token);
  localStorage.setItem(REFRESH_KEY, tokens.refresh_token);
}

export function clearTokens() {
  localStorage.removeItem(ACCESS_KEY);
  localStorage.removeItem(REFRESH_KEY);
}

export function getAccessToken(): string | null {
  return typeof window === "undefined" ? null : localStorage.getItem(ACCESS_KEY);
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: {
      "Content-Type": "application/json",
      ...(init.headers ?? {}),
    },
  });
  if (!res.ok) {
    let detail = `Хүсэлт амжилтгүй (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // keep default message
    }
    throw new Error(detail);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

export function register(email: string, password: string, name: string) {
  return request<TokenPair>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, name: name || null }),
  });
}

export function login(email: string, password: string) {
  return request<TokenPair>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export async function refreshTokens(): Promise<TokenPair | null> {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const tokens = await request<TokenPair>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
    });
    saveTokens(tokens);
    return tokens;
  } catch {
    clearTokens();
    return null;
  }
}

export async function logout() {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (refresh) {
    try {
      await request<void>("/auth/logout", {
        method: "POST",
        body: JSON.stringify({ refresh_token: refresh }),
      });
    } catch {
      // session may already be revoked; still clear local state
    }
  }
  clearTokens();
}

export async function fetchMe(): Promise<UserOut> {
  const doFetch = (token: string) =>
    request<UserOut>("/users/me", {
      headers: { Authorization: `Bearer ${token}` },
    });

  const access = getAccessToken();
  if (!access) throw new Error("Нэвтрээгүй байна");
  try {
    return await doFetch(access);
  } catch {
    const refreshed = await refreshTokens();
    if (!refreshed) throw new Error("Нэвтрээгүй байна");
    return doFetch(refreshed.access_token);
  }
}
