import { Hono } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../lib/auth";
import { assignments, fail, newId, nowIso, readBody } from "../lib/http";

const COLUMNS = "id, title, description, status, priority, due_date, completed_at, created_at";

const title = z.string().trim().min(1).max(255);
const priority = z.enum(["low", "medium", "high"]);
const TaskCreate = z.object({
  title,
  description: z.string().nullish(),
  priority: priority.default("medium"),
  due_date: z.iso.date().nullish(),
});
const TaskUpdate = z.object({
  title: title.optional(),
  description: z.string().nullish(),
  status: z.enum(["planned", "in_progress", "completed", "cancelled"]).optional(),
  priority: priority.optional(),
  due_date: z.iso.date().nullish(),
  clear_due_date: z.boolean().default(false),
});

const tasks = new Hono<App>();
tasks.use(requireUser);

tasks.get("/", async (c) => {
  const status = c.req.query("status_filter");
  const { results } = await c.env.DB.prepare(
    `SELECT ${COLUMNS} FROM tasks WHERE user_id = ? ${status ? "AND status = ?" : ""}
     ORDER BY due_date IS NULL, due_date, created_at DESC`,
  ).bind(c.var.user.id, ...(status ? [status] : [])).all();
  return c.json(results);
});

tasks.post("/", async (c) => {
  const body = await readBody(c, TaskCreate);
  const now = nowIso();
  const task = await c.env.DB.prepare(
    `INSERT INTO tasks (id, user_id, title, description, priority, due_date, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING ${COLUMNS}`,
  ).bind(newId(), c.var.user.id, body.title, body.description ?? null, body.priority, body.due_date ?? null, now, now).first();
  return c.json(task, 201);
});

tasks.patch("/:id", async (c) => {
  const { clear_due_date, ...sent } = await readBody(c, TaskUpdate);
  const now = nowIso();
  const set = assignments({
    ...sent,
    ...(clear_due_date && { due_date: null }),
    ...(sent.status && sent.status !== "completed" && { completed_at: null }),
    updated_at: now,
  });
  const complete = sent.status === "completed";
  const task = await c.env.DB.prepare(`UPDATE tasks SET ${set.sql}${complete ? ", completed_at=COALESCE(completed_at,?)" : ""} WHERE id = ? AND user_id = ? RETURNING ${COLUMNS}`)
    .bind(...set.values, ...(complete ? [now] : []), c.req.param("id"), c.var.user.id).first();
  if (!task) fail(404, "Task олдсонгүй");
  return c.json(task);
});

tasks.delete("/:id", async (c) => {
  const { meta } = await c.env.DB.prepare("DELETE FROM tasks WHERE id = ? AND user_id = ?").bind(c.req.param("id"), c.var.user.id).run();
  if (!meta.changes) fail(404, "Task олдсонгүй");
  return c.body(null, 204);
});

export default tasks;
