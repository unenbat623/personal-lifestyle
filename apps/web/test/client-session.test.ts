import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fetchMe, listTasks, logout } from "../lib/api";

const ok = (data: unknown) => Response.json(data);
const unauthorized = () => Response.json({ detail: "Unauthorized" }, { status: 401 });
describe("browser cookie session client", () => {
  let values: Map<string, string>;
  beforeEach(() => {
    values = new Map([["lifeos_access_token", "legacy-access"], ["lifeos_refresh_token", "legacy-refresh"]]);
    vi.stubGlobal("window", {});
    vi.stubGlobal("localStorage", {
      getItem: (key: string) => values.get(key) ?? null,
      removeItem: (key: string) => values.delete(key),
    });
    vi.stubGlobal("navigator", {});
  });
  afterEach(() => vi.unstubAllGlobals());

  it("exchanges the old token once and shares refresh across concurrent requests", async () => {
    let authenticated = false;
    let refreshes = 0;
    const fetchMock = vi.fn(async (url: string, init: RequestInit) => {
      expect(init.credentials).toBe("same-origin");
      expect(new Headers(init.headers).get("X-LifeOS-Session")).toBe("cookie");
      expect(new Headers(init.headers).has("Authorization")).toBe(false);
      if (url.endsWith("/auth/refresh")) {
        refreshes++;
        expect(JSON.parse(String(init.body))).toEqual({ refresh_token: "legacy-refresh" });
        authenticated = true;
        return ok({ token_type: "cookie" });
      }
      if (!authenticated) return unauthorized();
      return ok(url.endsWith("/tasks") ? [] : { id: "user" });
    });
    vi.stubGlobal("fetch", fetchMock);
    const [me, tasks] = await Promise.all([fetchMe(), listTasks()]);
    expect(me.id).toBe("user");
    expect(tasks).toEqual([]);
    expect(refreshes).toBe(1);
    expect(values.size).toBe(0);
  });

  it("clears legacy storage when an existing cookie session succeeds", async () => {
    const fetchMock = vi.fn(async () => ok({ id: "user" }));
    vi.stubGlobal("fetch", fetchMock);
    expect((await fetchMe()).id).toBe("user");
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(values.size).toBe(0);
  });

  it("does not pretend an offline logout succeeded", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => { throw new Error("offline"); }));
    await expect(logout()).rejects.toThrow("offline");
    expect(values.get("lifeos_refresh_token")).toBe("legacy-refresh");
  });
});
