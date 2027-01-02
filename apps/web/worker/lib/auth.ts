import { createHash, randomBytes } from "node:crypto";
import type { Context } from "hono";
import { createMiddleware } from "hono/factory";
import { sign, verify } from "hono/jwt";
import type { App, Bindings, UserRow } from "../env";
import { fail, newId, nowIso } from "./http";
import { cookieAccess } from "./session-cookies";

const ACCESS_MINUTES = 15;
const REFRESH_DAYS = 30;

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
export const randomToken = () => randomBytes(48).toString("base64url");
export const inFuture = (ms: number) => new Date(Date.now() + ms).toISOString();

export const toUserOut = (row: UserRow) => ({
  id: row.id,
  email: row.email,
  name: row.name,
  role: row.role,
  avatar_url: row.avatar_url,
  auth_provider: row.auth_provider,
  timezone: row.timezone,
  language: row.language,
});

/** Fails closed: there is no fallback secret. */
export function secretKey(env: Bindings): string {
  if (!env.SECRET_KEY || env.SECRET_KEY.length < 32) {
    console.error("SECRET_KEY is missing or shorter than 32 characters");
    fail(503, "Сервер тохируулагдаагүй байна (SECRET_KEY)");
  }
  return env.SECRET_KEY;
}

async function tokenPair(env: Bindings, userId: string, refreshToken: string, sessionId: string) {
  const now = Math.floor(Date.now() / 1000);
  const access = await sign({ sub: userId, sid: sessionId, type: "access", iat: now, exp: now + ACCESS_MINUTES * 60 }, secretKey(env), "HS256");
  return { access_token: access, refresh_token: refreshToken, token_type: "bearer" };
}

/** Starts a session. Only the hash of the refresh token is stored. */
export async function startSession(env: Bindings, userId: string, userAgent: string | null) {
  secretKey(env);
  const refresh = randomToken();
  const sessionId = newId();
  await env.DB.batch([
    env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ? AND expires_at < ?").bind(userId, nowIso()),
    env.DB.prepare("INSERT INTO auth_sessions (id, user_id, refresh_token_hash, user_agent, expires_at, created_at) VALUES (?, ?, ?, ?, ?, ?)")
      .bind(sessionId, userId, sha256(refresh), userAgent, inFuture(REFRESH_DAYS * 86_400_000), nowIso()),
  ]);
  return tokenPair(env, userId, refresh, sessionId);
}

export const requireUser = createMiddleware<App>(async (c, next) => {
  const token = c.req.header("Authorization")?.match(/^Bearer (.+)$/i)?.[1] ?? cookieAccess(c);
  if (!token) fail(401, "Нэвтрэх шаардлагатай");
  const payload = await verify(token, secretKey(c.env), "HS256").catch(() => null);
  if (payload?.type !== "access" || typeof payload.sid !== "string") fail(401, "Token хүчингүй эсвэл хугацаа нь дууссан");
  const user = await c.env.DB.prepare("SELECT u.* FROM users u JOIN auth_sessions s ON s.user_id=u.id WHERE u.id=? AND u.is_active=1 AND s.id=? AND s.revoked_at IS NULL AND s.expires_at>?").bind(String(payload.sub),payload.sid,nowIso()).first<UserRow>();
  if (!user) fail(401, "Хэрэглэгч олдсонгүй");
  if (c.req.method !== "GET" && !(await c.env.WRITE_LIMIT.limit({ key: user.id })).success) tooMany();
  c.set("user", user);
  await next();
});

/** Use after requireUser. */
export const requireAdmin = createMiddleware<App>(async (c, next) => {
  if (c.var.user.role !== "admin") fail(403, "Энэ үйлдлийг хийхэд админ эрх шаардлагатай");
  await next();
});

const tooMany = () => fail(429, "Хэт олон хүсэлт илгээлээ. Нэг минут хүлээгээд дахин оролдоно уу");

/** Slows down password guessing and mass sign-ups. Counts each action separately per address. */
export async function limitAuth(c: Context<App>, action: string) {
  const { success } = await c.env.AUTH_LIMIT.limit({ key: `${action}:${c.req.header("cf-connecting-ip") ?? "local"}` });
  if (!success) tooMany();
}
