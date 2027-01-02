import { Hono } from "hono";
import { z } from "zod";
import type { App, UserRow } from "../env";
import { inFuture, limitAuth, randomToken, secretKey, sha256, startSession } from "../lib/auth";
import { emailEnabled, sendResetEmail } from "../lib/email";
import { verifyGoogleToken } from "../lib/google";
import { fail, newId, nowIso, readBody } from "../lib/http";
import { hashPassword, verifyPassword } from "../lib/password";
import { clearSessionCookies, cookieMode, cookieRefresh, sessionResponse } from "../lib/session-cookies";

const email = z.string().trim().toLowerCase().max(254).pipe(z.email());
const password = z.string().min(8).max(128);
const token = z.string().min(1).max(4096);

const auth = new Hono<App>();
const agent = (header?: string) => header?.slice(0, 255) ?? null;

/** Tells the sign-in page which optional features are set up. The client id is public by design. */
auth.get("/config", (c) => c.json({ google_client_id: c.env.GOOGLE_CLIENT_ID || null, email: emailEnabled(c.env) }));

auth.post("/register", async (c) => {
  secretKey(c.env);
  await limitAuth(c, "register");
  const body = await readBody(c, z.object({ email, password, name: z.string().max(120).nullish() }));
  const user = await c.env.DB.prepare(
    "INSERT INTO users (id, email, hashed_password, name, created_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT(email) DO NOTHING RETURNING id",
  ).bind(newId(), body.email, await hashPassword(body.password), body.name ?? null, nowIso()).first<{ id: string }>();
  if (!user) fail(409, "Энэ имэйл хаяг бүртгэлтэй байна");
  return sessionResponse(c, await startSession(c.env, user.id, agent(c.req.header("user-agent"))), 201);
});

auth.post("/login", async (c) => {
  secretKey(c.env);
  await limitAuth(c, "login");
  const body = await readBody(c, z.object({ email, password: z.string().max(1024) }));
  const user = await c.env.DB.prepare("SELECT * FROM users WHERE email = ?").bind(body.email).first<UserRow>();
  if (!(await verifyPassword(body.password, user?.hashed_password)) || !user) fail(401, "Имэйл эсвэл нууц үг буруу байна");
  if (!user.is_active) fail(401, "Бүртгэл идэвхгүй байна");
  return sessionResponse(c, await startSession(c.env, user.id, agent(c.req.header("user-agent"))));
});

auth.post("/google", async (c) => {
  secretKey(c.env);
  await limitAuth(c, "google");
  const { id_token } = await readBody(c, z.object({ id_token: token }));
  const google = await verifyGoogleToken(c.env, id_token);
  const find = () => c.env.DB.prepare("SELECT * FROM users WHERE google_id = ?").bind(google.sub).first<UserRow>();
  let user = await find();
  if (!user) {
    // A matching email must never silently overwrite a pre-existing identity or password.
    // Account linking should require an authenticated, explicit linking flow.
    await c.env.DB.prepare(
      `INSERT INTO users (id, email, name, auth_provider, google_id, avatar_url, created_at)
       VALUES (?, ?, ?, 'google', ?, ?, ?) ON CONFLICT DO NOTHING`,
    ).bind(newId(), google.email, google.name ?? null, google.sub, google.picture ?? null, nowIso()).run();
    user = await find();
  }
  if (!user) fail(409, "Энэ имэйлээр өмнө нь бүртгүүлсэн байна. Өмнөх хэлбэрээрээ нэвтэрнэ үү.");
  if (!user.is_active) fail(400, "Бүртгэл идэвхгүй байна");
  return sessionResponse(c, await startSession(c.env, user.id, agent(c.req.header("user-agent"))));
});

auth.post("/refresh", async (c) => {
  secretKey(c.env);
  // Not AUTH_LIMIT: every open tab does this each quarter of an hour, and offices share one address.
  const { success } = await c.env.WRITE_LIMIT.limit({ key: `refresh:${c.req.header("cf-connecting-ip") ?? "local"}` });
  if (!success) fail(429, "Хэт олон хүсэлт илгээлээ. Нэг минут хүлээгээд дахин оролдоно уу");
  const body = await readBody(c, z.object({ refresh_token: token.optional() }));
  // Cookie sessions take precedence. An old browser can exchange its existing legacy token once.
  const refresh_token = cookieRefresh(c) ?? body.refresh_token;
  if (!refresh_token) fail(401, "Session хүчингүй байна");
  // One statement checks and revokes, so a token can be exchanged only once.
  const session = await c.env.DB.prepare(
    `UPDATE auth_sessions SET revoked_at = ?1 WHERE refresh_token_hash = ?2 AND revoked_at IS NULL AND expires_at > ?1
     AND user_id IN (SELECT id FROM users WHERE is_active = 1) RETURNING user_id, user_agent`,
  ).bind(nowIso(), sha256(refresh_token)).first<{ user_id: string; user_agent: string | null }>();
  if (!session) fail(401, "Session хүчингүй байна");
  return sessionResponse(c, await startSession(c.env, session.user_id, session.user_agent));
});

auth.post("/logout", async (c) => {
  const body = await readBody(c, z.object({ refresh_token: token.optional() }));
  const refresh_token = cookieRefresh(c) ?? body.refresh_token;
  if (refresh_token) await c.env.DB.prepare("UPDATE auth_sessions SET revoked_at = ? WHERE refresh_token_hash = ? AND revoked_at IS NULL")
    .bind(nowIso(), sha256(refresh_token)).run();
  if (cookieMode(c)) clearSessionCookies(c);
  return c.body(null, 204);
});

/** The token goes to the owner's inbox and never into the answer: whoever holds it can take over the account. */
auth.post("/forgot-password", async (c) => {
  if (!emailEnabled(c.env)) fail(503, "Имэйл илгээх үйлчилгээ тохируулагдаагүй тул нууц үг сэргээх боломжгүй байна");
  await limitAuth(c, "forgot");
  const body = await readBody(c, z.object({ email }));
  const reset = randomToken();
  const user = await c.env.DB.prepare("UPDATE users SET reset_token_hash = ?, reset_expires_at = ? WHERE email = ? AND is_active = 1 RETURNING id")
    .bind(sha256(reset), inFuture(60 * 60_000), body.email).first();
  // Sent after the answer, so neither the answer nor its timing reveals which addresses have an account.
  if (user) {
    c.executionCtx.waitUntil(sendResetEmail(c.env, body.email, reset).catch((error) => console.error("Reset email failed", error)));
  }
  return c.json({ message: "Хэрэв энэ хаяг бүртгэлтэй бол нууц үг сэргээх холбоос имэйлээр очно", reset_token: null });
});

auth.post("/reset-password", async (c) => {
  await limitAuth(c, "reset");
  const body = await readBody(c, z.object({ email, token, new_password: password }));
  const user = await c.env.DB.prepare(
    `UPDATE users SET hashed_password = ?, reset_token_hash = NULL, reset_expires_at = NULL
     WHERE email = ? AND reset_token_hash = ? AND reset_expires_at > ? AND is_active = 1 RETURNING id`,
  ).bind(await hashPassword(body.new_password), body.email, sha256(body.token), nowIso()).first<{ id: string }>();
  if (!user) fail(400, "Нууц үг сэргээх холбоос хүчингүй эсвэл хугацаа нь дууссан байна");
  await c.env.DB.prepare("DELETE FROM auth_sessions WHERE user_id = ?").bind(user.id).run();
  return c.json({ message: "Нууц үг амжилттай солигдлоо. Та шинэ нууц үгээрээ нэвтэрнэ үү.", reset_token: null });
});

export default auth;
