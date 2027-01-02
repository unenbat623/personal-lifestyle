import type { Context } from "hono";
import { getCookie, setCookie } from "hono/cookie";
import type { App } from "../env";

const ACCESS = "lifeos_access";
const REFRESH = "lifeos_refresh";
const HEADER = "x-lifeos-session";
type Tokens = { access_token: string; refresh_token: string; token_type: string };

// Browser clients explicitly opt in. Legacy API clients can continue using Bearer tokens.
export const cookieMode = (c: Context<App>) => c.req.header(HEADER) === "cookie";
export const cookieAccess = (c: Context<App>) => cookieMode(c) ? getCookie(c, ACCESS) : undefined;
export const cookieRefresh = (c: Context<App>) => cookieMode(c) ? getCookie(c, REFRESH) : undefined;
const options = (c: Context<App>, maxAge: number) => ({
  path: "/api/v1", httpOnly: true, sameSite: "Strict" as const,
  secure: new URL(c.req.url).protocol === "https:", maxAge,
});

export function sessionResponse(c: Context<App>, tokens: Tokens, status: 200 | 201 = 200) {
  if (!cookieMode(c)) return c.json(tokens, status);
  setCookie(c, ACCESS, tokens.access_token, options(c, 15 * 60));
  setCookie(c, REFRESH, tokens.refresh_token, options(c, 30 * 86400));
  return c.json({ token_type: "cookie" }, status);
}

export function clearSessionCookies(c: Context<App>) {
  setCookie(c, ACCESS, "", options(c, 0));
  setCookie(c, REFRESH, "", options(c, 0));
}
