import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { HTTPException } from "hono/http-exception";
import { secureHeaders } from "hono/secure-headers";
import type { App } from "./env";
import { ValidationError } from "./lib/http";
import googleSync from "./routes/google-sync";
import daily from "./routes/daily";
import auth from "./routes/auth";
import goals from "./routes/goals";
import habits from "./routes/habits";
import journal from "./routes/journal";
import tasks from "./routes/tasks";
import users from "./routes/users";

const app = new Hono<App>();

app.use(secureHeaders());
app.use(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});
// Browser sessions use a custom header, and unsafe requests cannot cross origins.
app.use(async (c, next) => {
  if (!["GET", "HEAD", "OPTIONS"].includes(c.req.method)) {
    const origin = c.req.header("origin");
    const site = c.req.header("sec-fetch-site");
    if ((origin && origin !== new URL(c.req.url).origin) || site === "cross-site") {
      return c.json({ detail: "Хөндлөн эх сурвалжаас хүсэлт илгээх боломжгүй" }, 403);
    }
  }
  await next();
});
app.use(bodyLimit({ maxSize: 512 * 1024, onError: (c) => c.json({ detail: "Илгээсэн мэдээлэл хэт том байна" }, 413) }));

app.get("/health", (c) => c.json({ status: "ok" }));
app.route("/api/v1/auth", auth);
app.route("/api/v1/daily", daily);
app.route("/api/v1/google", googleSync);
app.route("/api/v1/users", users);
app.route("/api/v1/tasks", tasks);
app.route("/api/v1/habits", habits);
app.route("/api/v1/goals", goals);
app.route("/api/v1/journal", journal);

app.notFound((c) => c.json({ detail: "Not Found" }, 404));

app.onError((error, c) => {
  if (error instanceof ValidationError) return c.json({ detail: error.issues }, 422);
  if (error instanceof HTTPException) return c.json({ detail: error.message }, error.status);
  console.error(error);
  return c.json({ detail: "Серверийн алдаа гарлаа. Дахин оролдоно уу" }, 500);
});

export default app;
