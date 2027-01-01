import { Hono } from "hono";
import { z } from "zod";
import type { App } from "../env";
import { requireUser } from "../lib/auth";
import { addDays, todayIn } from "../lib/dates";
import { fail, newId, nowIso, readBody, validate } from "../lib/http";

const daily = new Hono<App>();
daily.use(requireUser);
const dateSchema = z.iso.date();
const checkin = z.object({
  sleep_hours: z.number().min(0).max(24).nullable(),
  weight_kg: z.number().positive().max(1000).nullable(),
  energy: z.int().min(1).max(5).nullable(),
  mood: z.int().min(1).max(5).nullable(),
  reflection: z.string().max(10000),
});
const categories = ["work","study","language","fitness","income","expense","nutrition","social","travel","personal","other"] as const;
const timed = new Set(["work","study","language","fitness"]);
const activity = z.object({
  id: z.uuid(),
  category: z.enum(categories),
  title: z.string().trim().min(1).max(180),
  amount: z.int().min(0).max(1_000_000_000).nullable(),
  notes: z.string().max(2000),
}).superRefine((a, ctx) => {
  if (["income","expense"].includes(a.category) && (!a.amount || a.amount < 1))
    ctx.addIssue({ code:"custom",path:["amount"],message:"Мөнгөн дүн шаардлагатай" });
  if (timed.has(a.category) && a.amount !== null && a.amount > 1440)
    ctx.addIssue({ code:"custom",path:["amount"],message:"Өдрийн минут 1440-өөс ихгүй байна" });
  if (!timed.has(a.category) && !["income","expense"].includes(a.category) && a.amount !== null)
    ctx.addIssue({ code:"custom",path:["amount"],message:"Энэ төрөлд тоон дүн шаардлагагүй" });
});

// Optional starter plan. Existing records are never overwritten or duplicated.
const starterHabits = [
  ["Тогтмол хооллох", "🍲", 7], ["Нойрны хуваариа баримтлах", "🌙", 7],
  ["Дасгал эсвэл алхалт хийх", "💪", 5], ["Гадаад хэл давтах", "📚", 7],
  ["Карьертаа хэрэгтэй бодит ажил хийх", "💻", 5], ["Орлого зарлагаа бүртгэх", "💰", 7],
  ["Гэр бүл, ойр дотныхондоо анхаарал хандуулах", "🤝", 7],
  ["Өдрөө дүгнэх", "📝", 7],
] as const;
daily.post("/starter", async c => {
  const id = c.var.user.id;
  const rows = await c.env.DB.batch(starterHabits.map(([name, emoji, target]) =>
    c.env.DB.prepare(`INSERT INTO habits(id,user_id,name,emoji,color,target_per_week,created_at)
      SELECT ?,?,?,?,?,?,? WHERE NOT EXISTS(SELECT 1 FROM habits WHERE user_id=? AND name=?)`)
      .bind(newId(),id,name,emoji,"#6366f1",target,nowIso(),id,name)));
  return c.json({created: rows.reduce((sum,r)=>sum+(r.meta.changes??0),0)});
});

daily.get("/report", async c => {
  const today = todayIn(c.var.user.timezone);
  const to = validate(dateSchema, c.req.query("to") ?? today, "query", "to");
  const from = validate(dateSchema, c.req.query("from") ?? addDays(to,-29), "query", "from");
  if (from > to || to > today || to > addDays(from,365)) fail(422,"Хугацаа 366 хоногоос ихгүй байна");
  const id = c.var.user.id;
  const [checkins, activities, habits, tasks, journals, google] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT date,sleep_hours,weight_kg,energy,mood FROM daily_checkins WHERE user_id=? AND date BETWEEN ? AND ? ORDER BY date").bind(id,from,to),
    c.env.DB.prepare("SELECT date,category,COUNT(*) AS count,SUM(amount) AS amount FROM daily_activities WHERE user_id=? AND date BETWEEN ? AND ? GROUP BY date,category ORDER BY date").bind(id,from,to),
    c.env.DB.prepare("SELECT l.date,COUNT(*) AS count FROM habit_logs l JOIN habits h ON h.id=l.habit_id WHERE h.user_id=? AND l.date BETWEEN ? AND ? GROUP BY l.date").bind(id,from,to),
    c.env.DB.prepare("SELECT completed_at FROM tasks WHERE user_id=? AND status='completed' AND completed_at >= ? AND completed_at < ?").bind(id,addDays(from,-1),addDays(to,2)),
    c.env.DB.prepare("SELECT date FROM journal_entries WHERE user_id=? AND date BETWEEN ? AND ?").bind(id,from,to),
    c.env.DB.prepare("SELECT date,calendar_events,calendar_minutes,gmail_inbox,gmail_sent,tasks_completed,synced_at FROM google_daily WHERE user_id=? AND date BETWEEN ? AND ? ORDER BY date").bind(id,from,to),
  ]);
  const completion: Record<string,number> = {};
  for (const t of tasks.results as {completed_at:string}[]) {
    const date = new Intl.DateTimeFormat("en-CA",{timeZone:c.var.user.timezone,year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(t.completed_at));
    if (date>=from && date<=to) completion[date]=(completion[date]??0)+1;
  }
  return c.json({from,to,checkins:checkins.results,activities:activities.results,habits:habits.results,tasks:completion,journals:journals.results,google:google.results});
});
daily.get("/:date", async c => {
  const date=validate(dateSchema,c.req.param("date"),"path","date");
  const id=c.var.user.id;
  const [check, entries, google] = await c.env.DB.batch([
    c.env.DB.prepare("SELECT date,sleep_hours,weight_kg,energy,mood,reflection,updated_at FROM daily_checkins WHERE user_id=? AND date=?").bind(id,date),
    c.env.DB.prepare("SELECT id,date,category,title,amount,notes,created_at FROM daily_activities WHERE user_id=? AND date=? ORDER BY created_at DESC").bind(id,date),
    c.env.DB.prepare("SELECT date,calendar_events,calendar_minutes,gmail_inbox,gmail_sent,tasks_completed,synced_at FROM google_daily WHERE user_id=? AND date=?").bind(id,date),
  ]);
  return c.json({checkin:check.results[0]??null,activities:entries.results,google:google.results[0]??null});
});
daily.put("/:date", async c => {
  const date=validate(dateSchema,c.req.param("date"),"path","date");
  if(date>todayIn(c.var.user.timezone)) fail(422,"Ирээдүйн өдөр бүртгэх боломжгүй");
  const b=await readBody(c,checkin);
  return c.json(await c.env.DB.prepare(`INSERT INTO daily_checkins(user_id,date,sleep_hours,weight_kg,energy,mood,reflection,updated_at)
    VALUES(?,?,?,?,?,?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET sleep_hours=excluded.sleep_hours,weight_kg=excluded.weight_kg,energy=excluded.energy,mood=excluded.mood,reflection=excluded.reflection,updated_at=excluded.updated_at
    RETURNING date,sleep_hours,weight_kg,energy,mood,reflection,updated_at`).bind(c.var.user.id,date,b.sleep_hours,b.weight_kg,b.energy,b.mood,b.reflection,nowIso()).first());
});
daily.put("/:date/activity", async c => {
  const date=validate(dateSchema,c.req.param("date"),"path","date");
  if(date>todayIn(c.var.user.timezone)) fail(422,"Ирээдүйн өдөр бүртгэх боломжгүй");
  const b=await readBody(c,activity);
  const row=await c.env.DB.prepare(`INSERT INTO daily_activities(user_id,id,date,category,title,amount,notes,created_at) VALUES(?,?,?,?,?,?,?,?)
    ON CONFLICT(user_id,id) DO UPDATE SET category=excluded.category,title=excluded.title,amount=excluded.amount,notes=excluded.notes
    WHERE date=excluded.date RETURNING id,date,category,title,amount,notes,created_at`).bind(c.var.user.id,b.id,date,b.category,b.title,b.amount,b.notes,nowIso()).first();
  if(!row) fail(409,"Бүртгэл өөр өдөрт байна");
  return c.json(row);
});
daily.delete("/:date/activity/:id",async c=>{
  const date=validate(dateSchema,c.req.param("date"),"path","date");
  const {meta}=await c.env.DB.prepare("DELETE FROM daily_activities WHERE user_id=? AND date=? AND id=?").bind(c.var.user.id,date,c.req.param("id")).run();
  if(!meta.changes) fail(404,"Бүртгэл олдсонгүй");
  return c.body(null,204);
});
daily.delete("/:date",async c=>{
  const date=validate(dateSchema,c.req.param("date"),"path","date");
  await c.env.DB.prepare("DELETE FROM daily_checkins WHERE user_id=? AND date=?").bind(c.var.user.id,date).run();
  return c.body(null,204);
});
export default daily;
