// The API runs in the same Worker as this app.
const API_BASE = "/api/v1";

export interface TokenPair {
  access_token: string;
  refresh_token: string;
  token_type: string;
}

export interface UserOut {
  id: string;
  email: string;
  name: string | null;
  role: "user" | "admin";
  avatar_url: string | null;
  auth_provider: "email" | "google";
  timezone: string;
  language: string;
}

export interface Task {
  id: string;
  title: string;
  description: string | null;
  status: "planned" | "in_progress" | "completed" | "cancelled";
  priority: "low" | "medium" | "high";
  due_date: string | null;
  completed_at: string | null;
  created_at: string;
}

export interface HabitDay {
  date: string;
  done: boolean;
}

export interface Habit {
  id: string;
  name: string;
  emoji: string;
  color: string;
  target_per_week: number;
  done_today: boolean;
  streak: number;
  week: HabitDay[];
}

export interface Goal {
  id: string;
  title: string;
  why: string | null;
  category: string;
  status: "active" | "completed" | "paused";
  target_date: string | null;
  current_value: number;
  target_value: number;
  unit: string | null;
  created_at: string;
}

export interface JournalEntry {
  id: string;
  date: string;
  title: string | null;
  content: string;
  mood: number | null;
  gratitude: string | null;
  updated_at: string;
}

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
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
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  if (!res.ok) {
    let detail = `Хүсэлт амжилтгүй (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
    } catch {
      // keep default message
    }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

let refreshing: Promise<TokenPair | null> | null = null;

/** A refresh token works once, so requests that expire together must share one refresh. */
export function refreshTokens(): Promise<TokenPair | null> {
  refreshing ??= exchangeRefreshToken().finally(() => (refreshing = null));
  return refreshing;
}

async function exchangeRefreshToken(): Promise<TokenPair | null> {
  const refresh = localStorage.getItem(REFRESH_KEY);
  if (!refresh) return null;
  try {
    const tokens = await request<TokenPair>("/auth/refresh", {
      method: "POST",
      body: JSON.stringify({ refresh_token: refresh }),
    });
    saveTokens(tokens);
    return tokens;
  } catch (err) {
    // Being offline or rate limited does not end the session.
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    clearTokens();
    return null;
  }
}

/** Authenticated request with automatic one-shot token refresh on 401. */
async function authRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const access = getAccessToken();
  if (!access) throw new ApiError("Нэвтрээгүй байна", 401);
  try {
    return await request<T>(path, {
      ...init,
      headers: { ...(init.headers ?? {}), Authorization: `Bearer ${access}` },
    });
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    const refreshed = await refreshTokens();
    if (!refreshed) throw new ApiError("Нэвтрээгүй байна", 401);
    return request<T>(path, {
      ...init,
      headers: {
        ...(init.headers ?? {}),
        Authorization: `Bearer ${refreshed.access_token}`,
      },
    });
  }
}

// ---------- Auth ----------

export const fetchAuthConfig = () =>
  request<{ google_client_id: string | null; email: boolean }>("/auth/config");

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

export function loginWithGoogle(idToken: string) {
  return request<TokenPair>("/auth/google", {
    method: "POST",
    body: JSON.stringify({ id_token: idToken }),
  });
}

export function forgotPassword(email: string) {
  return request<{ message: string }>("/auth/forgot-password", {
    method: "POST",
    body: JSON.stringify({ email }),
  });
}

export function resetPassword(email: string, token: string, newPassword: string) {
  return request<{ message: string }>("/auth/reset-password", {
    method: "POST",
    body: JSON.stringify({ email, token, new_password: newPassword }),
  });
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

export const fetchMe = () => authRequest<UserOut>("/users/me");

// ---------- Tasks ----------

export const listTasks = () => authRequest<Task[]>("/tasks");
export const createTask = (data: {
  title: string;
  description?: string;
  priority?: string;
  due_date?: string | null;
}) => authRequest<Task>("/tasks", { method: "POST", body: JSON.stringify(data) });
export const updateTask = (id: string, data: Record<string, unknown>) =>
  authRequest<Task>(`/tasks/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteTask = (id: string) =>
  authRequest<void>(`/tasks/${id}`, { method: "DELETE" });

// ---------- Habits ----------

export const listHabits = () => authRequest<Habit[]>("/habits");
export const createHabit = (data: {
  name: string;
  emoji?: string;
  color?: string;
  target_per_week?: number;
}) => authRequest<Habit>("/habits", { method: "POST", body: JSON.stringify(data) });
export const toggleHabit = (id: string, date: string) =>
  authRequest<Habit>(`/habits/${id}/toggle`, {
    method: "POST",
    body: JSON.stringify({ date }),
  });
export const deleteHabit = (id: string) =>
  authRequest<void>(`/habits/${id}`, { method: "DELETE" });

// ---------- Goals ----------

export const listGoals = () => authRequest<Goal[]>("/goals");
export const createGoal = (data: Record<string, unknown>) =>
  authRequest<Goal>("/goals", { method: "POST", body: JSON.stringify(data) });
export const updateGoal = (id: string, data: Record<string, unknown>) =>
  authRequest<Goal>(`/goals/${id}`, { method: "PATCH", body: JSON.stringify(data) });
export const deleteGoal = (id: string) =>
  authRequest<void>(`/goals/${id}`, { method: "DELETE" });

// ---------- Journal ----------

export const listJournal = (limit = 30) =>
  authRequest<JournalEntry[]>(`/journal?limit=${limit}`);
export const getJournal = (date: string) =>
  authRequest<JournalEntry>(`/journal/${date}`);
export const upsertJournal = (
  date: string,
  data: { title?: string | null; content: string; mood?: number | null; gratitude?: string | null }
) => authRequest<JournalEntry>(`/journal/${date}`, { method: "PUT", body: JSON.stringify(data) });

// ---------- Helpers ----------

export function todayStr(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

// Daily tracking — all records belong to the signed-in account.
export type ActivityCategory = "work"|"study"|"language"|"fitness"|"income"|"expense"|"nutrition"|"social"|"travel"|"personal"|"other";
export type Checkin = {date:string;sleep_hours:number|null;weight_kg:number|null;energy:number|null;mood:number|null;reflection:string;updated_at:string};
export type DailyActivity = {id:string;date:string;category:ActivityCategory;title:string;amount:number|null;notes:string;created_at:string};
export type GoogleSummary = {date:string;calendar_events:number|null;calendar_minutes:number|null;gmail_inbox:number|null;gmail_sent:number|null;tasks_completed:number|null;synced_at:string};
export type DailyData={checkin:Checkin|null;activities:DailyActivity[];google:GoogleSummary|null};
export type DailyReport={from:string;to:string;checkins:Omit<Checkin,"reflection"|"updated_at">[];activities:{date:string;category:ActivityCategory;count:number;amount:number|null}[];habits:{date:string;count:number}[];tasks:Record<string,number>;journals:{date:string}[];google:GoogleSummary[]};
export const getDaily=(date:string)=>authRequest<DailyData>(`/daily/${date}`);
export const saveCheckin=(date:string,data:Omit<Checkin,"date"|"updated_at">)=>authRequest<Checkin>(`/daily/${date}`,{method:"PUT",body:JSON.stringify(data)});
export const deleteCheckin=(date:string)=>authRequest<void>(`/daily/${date}`,{method:"DELETE"});
export const saveActivity=(date:string,data:Omit<DailyActivity,"date"|"created_at">)=>authRequest<DailyActivity>(`/daily/${date}/activity`,{method:"PUT",body:JSON.stringify(data)});
export const deleteActivity=(date:string,id:string)=>authRequest<void>(`/daily/${date}/activity/${id}`,{method:"DELETE"});
export const getDailyReport=(from:string,to:string)=>authRequest<DailyReport>(`/daily/report?from=${from}&to=${to}`);
export type GoogleSource="calendar"|"gmail"|"tasks";
export type GoogleStatus={configured:boolean;connected:boolean;sources:GoogleSource[];last_success:string|null;last_error:string|null};
export const googleStatus=()=>authRequest<GoogleStatus>("/google/status");
export const connectGoogle=(sources:GoogleSource[])=>authRequest<{url:string}>("/google/connect",{method:"POST",body:JSON.stringify({sources})});
export const syncGoogle=(date:string)=>authRequest<unknown>("/google/sync",{method:"POST",body:JSON.stringify({date})});
export const disconnectGoogle=()=>authRequest<{revoked:boolean}>("/google/connection",{method:"DELETE"});
export function dateInZone(tz:string,date=new Date()):string{
  return new Intl.DateTimeFormat("en-CA",{timeZone:tz,year:"numeric",month:"2-digit",day:"2-digit"}).format(date);
}

export const addStarterHabits=()=>authRequest<{created:number}>("/daily/starter",{method:"POST",body:"{}"});

export const exportMyData=()=>authRequest<unknown>("/users/me/export");
