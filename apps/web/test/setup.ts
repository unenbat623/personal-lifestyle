import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, beforeEach, vi } from "vitest";
import { getPlatformProxy } from "wrangler";
import api from "../worker/api";
import type { Bindings } from "../worker/env";

/** Runs the real API against an empty local D1 that was built by the real migrations. */
export function testApi() {
  const dir = mkdtempSync(join(tmpdir(), "lifeos-test-"));
  let proxy: Awaited<ReturnType<typeof getPlatformProxy<Bindings>>>;
  const pending: Promise<unknown>[] = [];
  const ctx = { waitUntil: (promise: Promise<unknown>) => void pending.push(promise), passThroughOnException() {}, props: {} };

  const t = {
    env: {} as Bindings,
    /** Rate limiters refuse when this is set. */
    limited: false,
    async raw(method: string, path: string, options: { body?: unknown; headers?:Record<string,string> } = {}) {
      return api.request(`https://life.test/api/v1${path}`, {
        method,
        headers: { "Content-Type":"application/json", ...(options.headers??{}) },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      }, t.env, ctx);
    },
    async call(method: string, path: string, options: { body?: unknown; token?: string } = {}) {
      const response = await api.request(`/api/v1${path}`, {
        method,
        headers: { "Content-Type": "application/json", ...(options.token && { Authorization: `Bearer ${options.token}` }) },
        body: options.body === undefined ? undefined : JSON.stringify(options.body),
      }, t.env, ctx);
      const text = await response.text();
      return { status: response.status, body: text ? JSON.parse(text) : null };
    },
    async register(email = "test@example.com", password = "strongpass123") {
      const { body } = await t.call("POST", "/auth/register", { body: { email, password, name: "Тэст" } });
      return body as { access_token: string; refresh_token: string };
    },
    settle: () => Promise.all(pending.splice(0)),
  };

  beforeAll(async () => {
    proxy = await getPlatformProxy<Bindings>({ persist: { path: dir }, envFiles: [] });
    for (const file of readdirSync("migrations").sort()) {
      const sql = readFileSync(join("migrations", file), "utf8").replace(/^\s*--.*$/gm, "");
      for (const statement of sql.split(";")) if (statement.trim()) await proxy.env.DB.prepare(statement).run();
    }
  });
  beforeEach(async () => {
    const limiter = { limit: async () => ({ success: !t.limited }) };
    t.limited = false;
    t.env = { DB: proxy.env.DB, APP_URL: "https://life.test", AUTH_LIMIT: limiter, WRITE_LIMIT: limiter, SECRET_KEY: "s".repeat(32) };
    await t.env.DB.prepare("DELETE FROM users").run();
  });
  afterAll(async () => {
    vi.unstubAllGlobals();
    await proxy.dispose();
    rmSync(dir, { recursive: true, force: true });
  });
  return t;
}
