import { Hono } from "hono";
import { z } from "zod";
import type { App, UserRow } from "../env";
import { requireAdmin, requireUser, toUserOut } from "../lib/auth";
import { assignments, fail, readBody } from "../lib/http";

const users = new Hono<App>();
users.use(requireUser);

users.get("/me", (c) => c.json(toUserOut(c.var.user)));
const timezone = z.string().min(1).max(80).refine(value => {
  try { new Intl.DateTimeFormat("en", { timeZone: value }).format(); return true; }
  catch { return false; }
}, "Цагийн бүс хүчингүй байна");
users.patch("/me", async c => {
  const body = await readBody(c, z.strictObject({
    name: z.string().trim().max(120).nullable().optional(),
    timezone: timezone.optional(),
  }).refine(v => Object.keys(v).length > 0));
  const fields = assignments({ ...body, ...("name" in body && { name: body.name || null }) });
  const row = await c.env.DB.prepare(`UPDATE users SET ${fields.sql} WHERE id=? RETURNING *`)
    .bind(...fields.values,c.var.user.id).first<UserRow>();
  if (!row) fail(404,"Хэрэглэгч олдсонгүй");
  return c.json(toUserOut(row));
});


// User-owned plain JSON backup. Deliberately excludes passwords, tokens and sessions.
users.get("/me/export", async c => {
  const id = c.var.user.id;
  const tables = [
    ["tasks","SELECT id,title,description,status,priority,due_date,completed_at,created_at,updated_at FROM tasks WHERE user_id=? ORDER BY created_at"],
    ["habits","SELECT id,name,emoji,color,target_per_week,archived,created_at FROM habits WHERE user_id=? ORDER BY created_at"],
    ["habit_logs","SELECT l.habit_id,l.date FROM habit_logs l JOIN habits h ON h.id=l.habit_id WHERE h.user_id=? ORDER BY l.date"],
    ["goals","SELECT id,title,why,category,status,target_date,current_value,target_value,unit,created_at,updated_at FROM goals WHERE user_id=? ORDER BY created_at"],
    ["journal_entries","SELECT id,date,title,content,mood,gratitude,created_at,updated_at FROM journal_entries WHERE user_id=? ORDER BY date"],
    ["daily_checkins","SELECT date,sleep_hours,weight_kg,energy,mood,reflection,updated_at FROM daily_checkins WHERE user_id=? ORDER BY date"],
    ["daily_activities","SELECT id,date,category,title,amount,notes,created_at FROM daily_activities WHERE user_id=? ORDER BY date"],
    ["google_daily","SELECT date,calendar_events,calendar_minutes,gmail_inbox,gmail_sent,tasks_completed,synced_at FROM google_daily WHERE user_id=? ORDER BY date"],
  ] as const;
  // Limits are explicit: no partial export silently masquerades as a complete backup.
  const results = await c.env.DB.batch(tables.map(([,sql])=>c.env.DB.prepare(sql+" LIMIT 10001").bind(id)));
  if(results.some(r=>r.results.length>10000))fail(422,"Бүртгэл хэт олон байна. Хэсэгчлэн экспортлох шаардлагатай.");
  const backup={schema_version:2,exported_at:new Date().toISOString(),profile:toUserOut(c.var.user),records:Object.fromEntries(tables.map(([name],i)=>[name,results[i].results]))};
  return c.json(backup);
});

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
