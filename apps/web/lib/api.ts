// The API runs in the same Worker as this app.
const API_BASE = "/api/v1";

type CookieSession = { token_type: "cookie" };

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

// Transition: exchange any previous browser token once for HttpOnly cookies, then erase it.
const ACCESS_KEY = "lifeos_access_token";
const REFRESH_KEY = "lifeos_refresh_token";
function legacyRefresh(): string | null {
  try { return typeof window === "undefined" ? null : localStorage.getItem(REFRESH_KEY); }
  catch { return null; }
}
export function clearLegacyTokens() {
  try { localStorage.removeItem(ACCESS_KEY); localStorage.removeItem(REFRESH_KEY); }
  catch { /* Cookies remain usable when storage is disabled. */ }
}

async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers);
  headers.set("Content-Type", "application/json");
  headers.set("X-LifeOS-Session", "cookie");
  const res = await fetch(`${API_BASE}${path}`, { ...init, headers, credentials: "same-origin" });
  if (!res.ok) {
    let detail = `Хүсэлт амжилтгүй (${res.status})`;
    try {
      const body = await res.json();
      if (typeof body.detail === "string") detail = body.detail;
      else if (Array.isArray(body.detail)) detail = body.detail.map((i: { msg?: string }) => i.msg).filter(Boolean).join("; ") || detail;
    } catch { /* keep default message */ }
    throw new ApiError(detail, res.status);
  }
  if (res.status === 204) return undefined as T;
  return res.json();
}

let refreshing: Promise<boolean> | null = null;
async function exchangeSession(): Promise<boolean> {
  // Another tab may have refreshed while this request waited for the browser lock.
  try { await request<UserOut>("/users/me"); clearLegacyTokens(); return true; }
  catch (err) { if (!(err instanceof ApiError) || err.status !== 401) throw err; }
  try {
    await request<CookieSession>("/auth/refresh", {
      method: "POST", body: JSON.stringify({ refresh_token: legacyRefresh() ?? undefined }),
    });
    clearLegacyTokens();
    return true;
  } catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    // Do not clear cookies: another tab might have rotated the same refresh token.
    try { await request<UserOut>("/users/me"); clearLegacyTokens(); return true; }
    catch (again) { if (!(again instanceof ApiError) || again.status !== 401) throw again; }
    clearLegacyTokens();
    return false;
  }
}
async function withSessionLock<T>(run:()=>Promise<T>):Promise<T>{
  return typeof navigator !== "undefined" && navigator.locks
    ? await navigator.locks.request("lifeos-session-refresh", run)
    : await run();
}
function refreshSession(): Promise<boolean> {
  refreshing ??= withSessionLock(exchangeSession).finally(() => { refreshing = null; });
  return refreshing;
}

async function authRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  try { const value = await request<T>(path, init); clearLegacyTokens(); return value; }
  catch (err) {
    if (!(err instanceof ApiError) || err.status !== 401) throw err;
    if (!(await refreshSession())) throw new ApiError("Нэвтрээгүй байна", 401);
    return request<T>(path, init);
  }
}

// ---------- Auth ----------

export const fetchAuthConfig = () =>
  request<{ google_client_id: string | null; email: boolean }>("/auth/config");

export function register(email: string, password: string, name: string) {
  return request<CookieSession>("/auth/register", {
    method: "POST",
    body: JSON.stringify({ email, password, name: name || null }),
  });
}

export function login(email: string, password: string) {
  return request<CookieSession>("/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function loginWithGoogle(idToken: string) {
  return request<CookieSession>("/auth/google", {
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
  // An offline logout cannot clear an HttpOnly cookie; report failure rather than pretending.
  await withSessionLock(async()=>{
    await request<void>("/auth/logout", {
      method: "POST", body: JSON.stringify({ refresh_token: legacyRefresh() ?? undefined }),
    });
    clearLegacyTokens();
  });
}

export const fetchMe = () => authRequest<UserOut>("/users/me");
export const updateProfile = (data: {name?:string|null;timezone?:string}) => authRequest<UserOut>("/users/me",{method:"PATCH",body:JSON.stringify(data)});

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
