import { sign } from "hono/jwt";
import { afterEach, expect, test, vi } from "vitest";
import { testApi } from "./setup";

const t = testApi();
afterEach(() => vi.unstubAllGlobals());

const account = { email: "test@example.com", password: "strongpass123" };
const login = (password = account.password) => t.call("POST", "/auth/login", { body: { email: account.email, password } });
const me = async (token: string) => (await t.call("GET", "/users/me", { token })).body;

test("register returns tokens", async () => {
  const { status, body } = await t.call("POST", "/auth/register", { body: { ...account, name: "Тэст" } });
  expect(status).toBe(201);
  expect(body).toEqual({ access_token: expect.any(String), refresh_token: expect.any(String), token_type: "bearer" });
});

test("a duplicate email conflicts, in any letter case", async () => {
  await t.register();
  expect((await t.call("POST", "/auth/register", { body: account })).status).toBe(409);
  expect((await t.call("POST", "/auth/register", { body: { ...account, email: "TEST@example.com" } })).status).toBe(409);
});

test("a short password is rejected with a list of issues", async () => {
  const { status, body } = await t.call("POST", "/auth/register", { body: { email: "a@b.com", password: "short" } });
  expect(status).toBe(422);
  expect(body.detail[0].loc).toEqual(["body", "password"]);
});

test("login, then read the profile", async () => {
  await t.register();
  const { status, body } = await login();
  expect(status).toBe(200);
  expect(await me(body.access_token)).toEqual({
    id: expect.any(String), email: account.email, name: "Тэст", role: "user", avatar_url: null,
    auth_provider: "email", timezone: "Asia/Ulaanbaatar", language: "mn",
  });
});

test("a wrong password and an unknown email get the same answer", async () => {
  await t.register();
  const wrong = await login("wrongpass123");
  const unknown = await t.call("POST", "/auth/login", { body: { email: "nobody@example.com", password: "wrongpass123" } });
  expect(wrong.status).toBe(401);
  expect(unknown).toEqual(wrong);
});

test("the profile needs a valid access token", async () => {
  const { access_token } = await t.register();
  const { id } = await me(access_token);
  const exp = Math.floor(Date.now() / 1000) + 60;
  for (const token of [
    undefined,
    "bogus",
    await sign({ sub: id, type: "access", exp }, "x".repeat(32), "HS256"),
    await sign({ sub: id, type: "password_reset", exp }, t.env.SECRET_KEY!, "HS256"),
    await sign({ sub: id, type: "access", exp: exp - 120 }, t.env.SECRET_KEY!, "HS256"),
  ]) expect((await t.call("GET", "/users/me", { token })).status).toBe(401);
});

test("refresh rotates the token and each works once", async () => {
  const old = (await t.register()).refresh_token;
  const refresh = (refresh_token: string) => t.call("POST", "/auth/refresh", { body: { refresh_token } });
  const results = await Promise.all([refresh(old), refresh(old)]);
  expect(results.map((r) => r.status).sort()).toEqual([200, 401]);
  const next = results.find((r) => r.status === 200)!.body.refresh_token;
  expect(next).not.toBe(old);
  expect((await refresh(old)).status).toBe(401);
  expect((await refresh(next)).status).toBe(200);
});

test("logout revokes the session", async () => {
  const { refresh_token } = await t.register();
  expect((await t.call("POST", "/auth/logout", { body: { refresh_token } })).status).toBe(204);
  expect((await t.call("POST", "/auth/refresh", { body: { refresh_token } })).status).toBe(401);
});

test("a disabled account can neither sign in, refresh nor use its token", async () => {
  const { access_token, refresh_token } = await t.register();
  await t.env.DB.prepare("UPDATE users SET is_active = 0").run();
  expect((await login()).status).toBe(401);
  expect((await t.call("POST", "/auth/refresh", { body: { refresh_token } })).status).toBe(401);
  expect((await t.call("GET", "/users/me", { token: access_token })).status).toBe(401);
});

const google = (claims: object = {}) => {
  t.env.GOOGLE_CLIENT_ID = "our-client";
  vi.stubGlobal("fetch", async () => Response.json({
    iss: "https://accounts.google.com", aud: "our-client", sub: "google-12345", email: "guser@example.com",
    email_verified: "true", name: "Google User", picture: "https://lh3.google.com/pic.jpg", ...claims,
  }));
  return t.call("POST", "/auth/google", { body: { id_token: "token" } });
};

test("google creates an account once", async () => {
  const { status, body } = await google();
  expect(status).toBe(200);
  const profile = await me(body.access_token);
  expect(profile).toMatchObject({
    email: "guser@example.com", name: "Google User", role: "user", auth_provider: "google", avatar_url: "https://lh3.google.com/pic.jpg",
  });
  expect((await me((await google()).body.access_token)).id).toBe(profile.id);
});

test("google never silently replaces an existing password identity", async () => {
  const old = await t.register();
  const { id } = await me(old.access_token);
  expect((await google({ email: account.email })).status).toBe(409);
  expect(await me(old.access_token)).toMatchObject({ id, email: account.email, auth_provider: "email" });
  expect((await login()).status).toBe(200);
  expect((await t.call("POST", "/auth/refresh", { body: { refresh_token: old.refresh_token } })).status).toBe(200);
});

test("different Google subject cannot take over a linked email", async () => {
  const first = await google();
  expect(first.status).toBe(200);
  expect((await google({ sub: "another-google-user" })).status).toBe(409);
  expect((await me(first.body.access_token)).email).toBe("guser@example.com");
});

test("google tokens for another site, from another issuer or without a verified email are refused", async () => {
  for (const claims of [{ aud: "other" }, { iss: "https://evil.test" }, { email_verified: "false" }, { email: undefined }]) {
    expect((await google(claims)).status).toBe(400);
  }
});

test("google is off without a client id, also for the old test token", async () => {
  const { status } = await t.call("POST", "/auth/google", { body: { id_token: "test_google:sub=1,email=a@b.com" } });
  expect(status).toBe(503);
  expect((await t.call("GET", "/auth/config")).body).toEqual({ google_client_id: null, email: false });
});

test("only an admin lists users and changes roles", async () => {
  const { access_token: token } = await t.register();
  const { id } = await me(token);
  const promote = () => t.call("PATCH", `/users/${id}/role`, { token, body: { role: "admin" } });
  expect((await t.call("GET", "/users")).status).toBe(401);
  expect((await t.call("GET", "/users", { token })).status).toBe(403);
  expect((await promote()).status).toBe(403);
  await t.env.DB.prepare("UPDATE users SET role = 'admin'").run();
  const list = await t.call("GET", "/users", { token });
  expect(list.status).toBe(200);
  expect(list.body).toHaveLength(1);
  expect(JSON.stringify(list.body)).not.toContain("pbkdf2");
  expect((await promote()).body.role).toBe("admin");
  expect((await t.call("PATCH", `/users/${id}/role`, { token, body: { role: "owner" } })).status).toBe(400);
  expect((await t.call("PATCH", "/users/none/role", { token, body: { role: "user" } })).status).toBe(404);
});

test("password reset: the token only goes to the inbox, works once and ends old sessions", async () => {
  const { refresh_token } = await t.register();
  const forgot = (email: string) => t.call("POST", "/auth/forgot-password", { body: { email } });
  expect((await forgot(account.email)).status).toBe(503);

  Object.assign(t.env, { RESEND_API_KEY: "key", EMAIL_FROM: "LifeOS <no-reply@life.test>" });
  const send = vi.fn(async (_url: string, _init: { body: string }) => Response.json({}));
  vi.stubGlobal("fetch", send);
  const known = await forgot(account.email);
  expect(known.status).toBe(200);
  expect(known.body.reset_token).toBeNull();
  expect(await forgot("nobody@example.com")).toEqual(known);
  await t.settle();
  expect(send).toHaveBeenCalledTimes(1);
  const mail = JSON.parse(send.mock.calls[0][1].body);
  expect(mail.to).toEqual([account.email]);
  const token = new URL(mail.text.match(/https:\S+/)[0]).searchParams.get("token")!;

  const reset = (email: string, value = token) =>
    t.call("POST", "/auth/reset-password", { body: { email, token: value, new_password: "brandnewpassword999" } });
  expect((await reset("other@example.com")).status).toBe(400);
  expect((await reset(account.email, "guess")).status).toBe(400);
  expect((await reset(account.email)).status).toBe(200);
  expect((await reset(account.email)).status).toBe(400);
  expect((await login()).status).toBe(401);
  expect((await login("brandnewpassword999")).status).toBe(200);
  expect((await t.call("POST", "/auth/refresh", { body: { refresh_token } })).status).toBe(401);
});

test("an expired reset token is refused", async () => {
  await t.register();
  Object.assign(t.env, { RESEND_API_KEY: "key", EMAIL_FROM: "a@b.test" });
  const send = vi.fn(async (_url: string, _init: { body: string }) => Response.json({}));
  vi.stubGlobal("fetch", send);
  await t.call("POST", "/auth/forgot-password", { body: { email: account.email } });
  await t.settle();
  await t.env.DB.prepare("UPDATE users SET reset_expires_at = '2020-01-01T00:00:00.000Z'").run();
  const token = new URL(JSON.parse(send.mock.calls[0][1].body).text.match(/https:\S+/)[0]).searchParams.get("token");
  const { status } = await t.call("POST", "/auth/reset-password", { body: { email: account.email, token, new_password: "brandnewpassword999" } });
  expect(status).toBe(400);
});

test("without a secret nobody can sign up, sign in or use a token", async () => {
  const { access_token } = await t.register();
  t.env.SECRET_KEY = undefined;
  expect((await t.call("POST", "/auth/register", { body: { ...account, email: "new@example.com" } })).status).toBe(503);
  expect((await login()).status).toBe(503);
  expect((await t.call("GET", "/tasks", { token: access_token })).status).toBe(503);
});

test("rate limits answer 429 on sign-in and on writes, but not on reads", async () => {
  const { access_token: token } = await t.register();
  t.limited = true;
  expect((await login()).status).toBe(429);
  expect((await t.call("POST", "/tasks", { token, body: { title: "x" } })).status).toBe(429);
  expect((await t.call("GET", "/tasks", { token })).status).toBe(200);
});
