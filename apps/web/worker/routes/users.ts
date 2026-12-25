import { Hono } from "hono";
import { z } from "zod";
import type { App, UserRow } from "../env";
import { requireAdmin, requireUser, toUserOut } from "../lib/auth";
import { fail, readBody } from "../lib/http";

const users = new Hono<App>();
users.use(requireUser);

users.get("/me", (c) => c.json(toUserOut(c.var.user)));

users.get("/", requireAdmin, async (c) => {
  const { results } = await c.env.DB.prepare("SELECT * FROM users ORDER BY created_at DESC").all<UserRow>();
  return c.json(results.map(toUserOut));
});

users.patch("/:id/role", requireAdmin, async (c) => {
  const { role } = await readBody(c, z.object({ role: z.string() }));
  if (role !== "admin" && role !== "user") fail(400, "Role must be either 'admin' or 'user'");
  const user = await c.env.DB.prepare("UPDATE users SET role = ? WHERE id = ? RETURNING *").bind(role, c.req.param("id")).first<UserRow>();
  if (!user) fail(404, "Хэрэглэгч олдсонгүй");
  return c.json(toUserOut(user));
});

export default users;
