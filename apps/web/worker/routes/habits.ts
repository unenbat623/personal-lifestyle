import { Hono, type Context } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../lib/auth";
import { addDays, todayIn } from "../lib/dates";
import { fail, newId, nowIso, readBody } from "../lib/http";

type HabitRow = { id: string; name: string; emoji: string; color: string; target_per_week: number };

const HabitCreate = z.object({
  name: z.string().trim().min(1).max(120),
  emoji: z.string().max(16).default("✅"),
  color: z.string().max(16).default("#6366f1"),
  target_per_week: z.int().min(1).max(7).default(7),
});

function habitOut(habit: HabitRow, logs: Set<string>, today: string) {
  // A streak may still be alive if today isn't logged yet — start from yesterday then.
  let day = logs.has(today) ? today : addDays(today, -1);
  let streak = 0;
  for (; logs.has(day); day = addDays(day, -1)) streak++;
  const week = Array.from({ length: 7 }, (_, i) => addDays(today, i - 6)).map((date) => ({ date, done: logs.has(date) }));
  const { id, name, emoji, color, target_per_week } = habit;
  return { id, name, emoji, color, target_per_week, done_today: logs.has(today), streak, week };
}

/** All of the user's habits, or only the one with this id. */
async function loadHabits(c: Context<App>, id?: string) {
  const today = todayIn(c.var.user.timezone);
  const filter = `h.user_id = ? AND h.archived = 0 ${id ? "AND h.id = ?" : ""}`;
  const args = [c.var.user.id, ...(id ? [id] : [])];
  const [habits, logs] = await c.env.DB.batch([
    c.env.DB.prepare(`SELECT h.* FROM habits h WHERE ${filter} ORDER BY h.created_at`).bind(...args),
    c.env.DB.prepare(`SELECT l.habit_id, l.date FROM habit_logs l JOIN habits h ON h.id = l.habit_id WHERE ${filter} AND l.date >= ?`)
      .bind(...args, addDays(today, -371)),
  ]);
  const byHabit = Map.groupBy(logs.results as { habit_id: string; date: string }[], (log) => log.habit_id);
  return (habits.results as HabitRow[]).map((habit) =>
    habitOut(habit, new Set(byHabit.get(habit.id)?.map((log) => log.date)), today));
}

const habits = new Hono<App>();
habits.use(requireUser);

habits.get("/", async (c) => c.json(await loadHabits(c)));

habits.post("/", async (c) => {
  const body = await readBody(c, HabitCreate);
  const id = newId();
  await c.env.DB.prepare("INSERT INTO habits (id, user_id, name, emoji, color, target_per_week, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .bind(id, c.var.user.id, body.name, body.emoji, body.color, body.target_per_week, nowIso()).run();
  return c.json((await loadHabits(c, id))[0], 201);
});

habits.post("/:id/toggle", async (c) => {
  const id = c.req.param("id");
  const owned = await c.env.DB.prepare("SELECT 1 FROM habits WHERE id = ? AND user_id = ? AND archived = 0").bind(id, c.var.user.id).first();
  if (!owned) fail(404, "Дадал олдсонгүй");
  const { date } = await readBody(c, z.object({ date: z.iso.date() }));
  if (date > todayIn(c.var.user.timezone)) fail(422, "Ирээдүйн өдөр тэмдэглэх боломжгүй");
  const { meta } = await c.env.DB.prepare("DELETE FROM habit_logs WHERE habit_id = ? AND date = ?").bind(id, date).run();
  if (!meta.changes) await c.env.DB.prepare("INSERT INTO habit_logs (habit_id, date) VALUES (?, ?) ON CONFLICT DO NOTHING").bind(id, date).run();
  return c.json((await loadHabits(c, id))[0]);
});

habits.delete("/:id", async (c) => {
  const { meta } = await c.env.DB.prepare("UPDATE habits SET archived = 1 WHERE id = ? AND user_id = ? AND archived = 0")
    .bind(c.req.param("id"), c.var.user.id).run();
  if (!meta.changes) fail(404, "Дадал олдсонгүй");
  return c.body(null, 204);
});

export default habits;
