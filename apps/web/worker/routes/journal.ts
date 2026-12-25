import { Hono, type Context } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../lib/auth";
import { todayIn } from "../lib/dates";
import { fail, newId, nowIso, readBody, validate } from "../lib/http";

const COLUMNS = "id, date, title, content, mood, gratitude, updated_at";

const JournalUpsert = z.object({
  title: z.string().max(255).nullish(),
  content: z.string().default(""),
  mood: z.int().min(1).max(5).nullish(),
  gratitude: z.string().nullish(),
});

const entryDate = (c: Context<App>) => validate(z.iso.date(), c.req.param("date"), "path", "entry_date");

const journal = new Hono<App>();
journal.use(requireUser);

journal.get("/", async (c) => {
  const limit = validate(z.coerce.number().int().min(0).default(30), c.req.query("limit"), "query", "limit");
  const { results } = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM journal_entries WHERE user_id = ? ORDER BY date DESC LIMIT ?`)
    .bind(c.var.user.id, Math.min(limit, 100)).all();
  return c.json(results);
});

journal.get("/:date", async (c) => {
  const entry = await c.env.DB.prepare(`SELECT ${COLUMNS} FROM journal_entries WHERE user_id = ? AND date = ?`)
    .bind(c.var.user.id, entryDate(c)).first();
  if (!entry) fail(404, "Тэмдэглэл олдсонгүй");
  return c.json(entry);
});

journal.put("/:date", async (c) => {
  const date = entryDate(c);
  const body = await readBody(c, JournalUpsert);
  if (date > todayIn(c.var.user.timezone)) fail(422, "Ирээдүйн өдөрт тэмдэглэл бичих боломжгүй");
  const now = nowIso();
  const entry = await c.env.DB.prepare(
    `INSERT INTO journal_entries (id, user_id, date, title, content, mood, gratitude, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
     ON CONFLICT(user_id, date) DO UPDATE SET title = excluded.title, content = excluded.content, mood = excluded.mood,
       gratitude = excluded.gratitude, updated_at = excluded.updated_at
     RETURNING ${COLUMNS}`,
  ).bind(newId(), c.var.user.id, date, body.title ?? null, body.content, body.mood ?? null, body.gratitude ?? null, now, now).first();
  return c.json(entry);
});

journal.delete("/:date", async (c) => {
  await c.env.DB.prepare("DELETE FROM journal_entries WHERE user_id = ? AND date = ?").bind(c.var.user.id, entryDate(c)).run();
  return c.body(null, 204);
});

export default journal;
