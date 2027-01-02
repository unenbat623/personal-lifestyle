import { Hono } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../lib/auth";
import { assignments, fail, newId, nowIso, readBody } from "../lib/http";

const COLUMNS = "id, title, why, category, status, target_date, current_value, target_value, unit, created_at";

const title = z.string().trim().min(1).max(255);
const category = z.string().max(30);
const GoalCreate = z.object({
  title,
  why: z.string().nullish(),
  category: category.default("personal"),
  target_date: z.iso.date().nullish(),
  current_value: z.number().default(0),
  target_value: z.number().positive().default(100),
  unit: z.string().max(30).nullish(),
});
const GoalUpdate = z.object({
  title: title.optional(),
  why: z.string().nullish(),
  category: category.optional(),
  status: z.enum(["active", "completed", "paused"]).optional(),
  target_date: z.iso.date().nullish(),
  current_value: z.number().optional(),
  target_value: z.number().positive().optional(),
  unit: z.string().max(30).nullish(),
});

const goals = new Hono<App>();
goals.use(requireUser);

goals.get("/", async (c) => {
  const { results } = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM goals WHERE user_id = ? ORDER BY created_at DESC`)
    .bind(c.var.user.id).all();
  return c.json(results);
});

goals.post("/", async (c) => {
  const body = await readBody(c, GoalCreate);
  const now = nowIso();
  const goal = await c.env.DB.prepare(
    `INSERT INTO goals (id, user_id, title, why, category, target_date, current_value, target_value, unit, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}`,
  ).bind(newId(), c.var.user.id, body.title, body.why ?? null, body.category, body.target_date ?? null,
    body.current_value, body.target_value, body.unit ?? null, now, now).first();
  return c.json(goal, 201);
});

goals.patch("/:id", async (c) => {
  const set = assignments({ ...(await readBody(c, GoalUpdate)), updated_at: nowIso() });
  const goal = await c.env.DB.prepare(`UPDATE goals SET ${set.sql} WHERE id = ? AND user_id = ? RETURNING ${COLUMNS}`)
    .bind(...set.values, c.req.param("id"), c.var.user.id).first();
  if (!goal) fail(404, "Зорилго олдсонгүй");
  return c.json(goal);
});

goals.delete("/:id", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM goals WHERE id = ? AND user_id = ?").bind(c.req.param("id"), c.var.user.id).run();
  if (!meta.changes) fail(404, "Зорилго олдсонгүй");
  return c.body(null, 204);
});

export default goals;
