import type { ExecutionContext } from "@cloudflare/workers-types";
import web from "vinext/server/fetch-handler";
import api from "./api";
import type { Bindings } from "./env";

/** One Worker serves both: the API answers its own paths, Next.js everything else. */
export default {
  fetch(request: Request, env: Bindings, ctx: ExecutionContext) {
    const { pathname } = new URL(request.url);
    if (pathname === "/health" || pathname === "/api" || pathname.startsWith("/api/")) {
      return api.fetch(request, env, ctx as never);
    }
    return web.fetch(request, env, ctx as never);
  },
};
