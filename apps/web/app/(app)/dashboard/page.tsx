"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useUser } from "@/lib/useUser";
import {
  createTask,
  listGoals,
  listHabits,
  listJournal,
  listTasks,
  dateInZone,
  toggleHabit,
  updateTask,
  type Goal,
  type Habit,
  type JournalEntry,
  type Task,
} from "@/lib/api";
import { saved, showError } from "@/lib/errors";
import { CheckIcon, ChevronRightIcon, PlusIcon } from "@/components/icons";

const WEEKDAYS = ["Ням", "Даваа", "Мягмар", "Лхагва", "Пүрэв", "Баасан", "Бямба"];
const MONTHS = [
  "1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар",
  "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар",
];

const WEATHER_CODES: Record<number, [string, string]> = {
  0: ["☀️", "Цэлмэг"], 1: ["🌤", "Багавтар үүлтэй"], 2: ["⛅️", "Үүлэрхэг"],
  3: ["☁️", "Бүрхэг"], 45: ["🌫", "Манантай"], 48: ["🌫", "Манантай"],
  51: ["🌦", "Шиврээ бороо"], 53: ["🌦", "Шиврээ бороо"], 55: ["🌧", "Шиврээ бороо"],
  61: ["🌧", "Бороо"], 63: ["🌧", "Бороо"], 65: ["🌧", "Аадар бороо"],
  71: ["🌨", "Цас"], 73: ["🌨", "Цас"], 75: ["❄️", "Их цас"],
  80: ["🌦", "Усархаг бороо"], 81: ["🌧", "Усархаг бороо"], 82: ["⛈", "Аадар"],
  95: ["⛈", "Аянга цахилгаан"],
};

interface Weather {
  temp: number;
  feels: number;
  code: number;
  wind: number;
  humidity: number;
  tmax: number;
  tmin: number;
}

const PRIORITY_DOT: Record<string, string> = {
  high: "bg-rose-400",
  medium: "bg-amber-400",
  low: "bg-sky-400",
};

export default function DashboardPage() {
  const user = useUser();
  const [now, setNow] = useState(new Date());
  const [tasks, setTasks] = useState<Task[]>([]);
  const [habits, setHabits] = useState<Habit[]>([]);
  const [goals, setGoals] = useState<Goal[]>([]);
  const [journal, setJournal] = useState<JournalEntry | null>(null);
  const [weather, setWeather] = useState<Weather | "failed" | null>(null);
  const [newTask, setNewTask] = useState("");

  const today = dateInZone(user.timezone, now);

  const reload = useCallback(() => {
    listTasks().then(setTasks).catch(showError);
    listHabits().then(setHabits).catch(showError);
    listGoals().then(setGoals).catch(showError);
    listJournal(1)
      .then((entries) => setJournal(entries.find((e) => e.date === today) ?? null))
      .catch(showError);
  }, [today]);

  useEffect(reload, [reload]);

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    // Ulaanbaatar default; open-meteo needs no API key.
    fetch(
      "https://api.open-meteo.com/v1/forecast?latitude=47.92&longitude=106.92&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,relative_humidity_2m&daily=temperature_2m_max,temperature_2m_min&timezone=auto&forecast_days=1"
    )
      .then((r) => r.json())
      .then((d) =>
        setWeather({
          temp: Math.round(d.current.temperature_2m),
          feels: Math.round(d.current.apparent_temperature),
          code: d.current.weather_code,
          wind: Math.round(d.current.wind_speed_10m),
          humidity: d.current.relative_humidity_2m,
          tmax: Math.round(d.daily.temperature_2m_max[0]),
          tmin: Math.round(d.daily.temperature_2m_min[0]),
        })
      )
      .catch(() => setWeather("failed"));
  }, []);

  const todayTasks = tasks.filter(
    (t) =>
      t.status !== "cancelled" &&
      (t.due_date === today || (t.due_date !== null && t.due_date < today && t.status !== "completed"))
  );
  const doneCount = todayTasks.filter((t) => t.status === "completed").length;
  const completion = todayTasks.length
    ? Math.round((doneCount / todayTasks.length) * 100)
    : 0;
  const habitsDone = habits.filter((h) => h.done_today).length;
  const bestStreak = habits.reduce((m, h) => Math.max(m, h.streak), 0);
  const activeGoals = goals.filter((g) => g.status === "active").slice(0, 3);

  const parts = new Intl.DateTimeFormat("en-GB",{timeZone:user.timezone,hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(now);
  const hour = Number(parts.find(p=>p.type==="hour")?.value??0);
  const minute = parts.find(p=>p.type==="minute")?.value??"00";
  const zonedDate = new Date(today+"T00:00:00Z");
  const greeting =
    hour < 5 ? "Сайхан амраарай" : hour < 12 ? "Өглөөний мэнд" : hour < 18 ? "Өдрийн мэнд" : "Оройн мэнд";

  async function onQuickAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newTask.trim()) return;
    if (!(await saved(createTask({ title: newTask.trim(), due_date: today })))) return;
    setNewTask("");
    reload();
  }

  async function onToggleTask(task: Task) {
    const status = task.status === "completed" ? "planned" : "completed";
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    await saved(updateTask(task.id, { status }));
    reload();
  }

  async function onToggleHabit(habit: Habit) {
    const updated = await saved(toggleHabit(habit.id, today));
    if (updated) setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated.value : h)));
  }

  const wc = weather && weather !== "failed" ? WEATHER_CODES[weather.code] ?? ["🌡", "—"] : null;

  return (
    <div className="space-y-6">
      {/* Greeting */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-slate-400">
            {WEEKDAYS[zonedDate.getUTCDay()]}, {MONTHS[zonedDate.getUTCMonth()]} {zonedDate.getUTCDate()}, {zonedDate.getUTCFullYear()}
          </p>
          <h1 className="mt-1 text-3xl font-bold tracking-tight">
            {greeting}, {user.name?.split(" ")[0] ?? "танд"} 👋
          </h1>
        </div>
        <p className="text-4xl font-bold tabular-nums text-slate-300">
          {String(hour).padStart(2, "0")}:{minute}
        </p>
      </header>

      <Link href="/daily" className="card flex items-center justify-between gap-4 hover:border-indigo-400/50 transition"><div><h2 className="font-semibold">Өдрийн бүртгэл</h2><p className="mt-1 text-sm text-slate-400">Нойр, ажил, дасгал, хэл, мөнгө болон бусад ахицаа тэмдэглэх</p></div><ChevronRightIcon /></Link>
      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="card">
          <p className="text-xs font-medium text-slate-400">Өнөөдрийн гүйцэтгэл</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-indigo-400">{completion}%</span>
            <span className="text-xs text-slate-500">{doneCount}/{todayTasks.length} ажил</span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
            <div
              className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all"
              style={{ width: `${completion}%` }}
            />
          </div>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-400">Дадал</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-emerald-400">{habitsDone}</span>
            <span className="text-xs text-slate-500">/ {habits.length} хийсэн</span>
          </div>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-400">Хамгийн урт цуврал</p>
          <div className="mt-2 flex items-baseline gap-1">
            <span className="text-3xl font-bold text-amber-400">{bestStreak}</span>
            <span className="text-xs text-slate-500">хоног 🔥</span>
          </div>
        </div>
        <div className="card">
          <p className="text-xs font-medium text-slate-400">Цаг агаар · УБ</p>
          {weather === "failed" ? (
            <p className="mt-2 text-sm text-slate-500">Мэдээлэл авч чадсангүй</p>
          ) : weather && wc ? (
            <div className="mt-1">
              <div className="flex items-center gap-2">
                <span className="text-2xl">{wc[0]}</span>
                <span className="text-3xl font-bold">{weather.temp}°</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {wc[1]} · {weather.tmin}°…{weather.tmax}° · салхи {weather.wind} км/ц
              </p>
            </div>
          ) : (
            <p className="mt-2 text-sm text-slate-500">Ачааллаж байна…</p>
          )}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        {/* Today tasks */}
        <section className="card lg:col-span-2">
          <div className="card-title justify-between">
            <span>📋 Өнөөдрийн ажлууд</span>
            <Link href="/tasks" className="flex items-center text-xs text-indigo-400 hover:underline">
              Бүгд <ChevronRightIcon />
            </Link>
          </div>
          <form onSubmit={onQuickAdd} className="mb-4 flex gap-2">
            <input
              className="input"
              placeholder="Шинэ ажил нэмэх…"
              maxLength={255}
              value={newTask}
              onChange={(e) => setNewTask(e.target.value)}
            />
            <button type="submit" className="btn-primary shrink-0 !px-3">
              <PlusIcon />
            </button>
          </form>
          {todayTasks.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Өнөөдөрт төлөвлөсөн ажил алга. Дээрээс нэмээрэй ✨
            </p>
          ) : (
            <ul className="space-y-1">
              {todayTasks.map((task) => (
                <li
                  key={task.id}
                  className="group flex items-center gap-3 rounded-xl px-2 py-2 transition hover:bg-white/[0.03]"
                >
                  <button
                    onClick={() => onToggleTask(task)}
                    className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                      task.status === "completed"
                        ? "border-indigo-500 bg-indigo-500 text-white"
                        : "border-slate-600 hover:border-indigo-400"
                    }`}
                  >
                    {task.status === "completed" && <CheckIcon className="text-[12px]" />}
                  </button>
                  <span className={`h-2 w-2 shrink-0 rounded-full ${PRIORITY_DOT[task.priority]}`} />
                  <span
                    className={`flex-1 text-sm ${
                      task.status === "completed" ? "text-slate-500 line-through" : ""
                    }`}
                  >
                    {task.title}
                  </span>
                  {task.due_date && task.due_date < today && task.status !== "completed" && (
                    <span className="chip border-rose-500/30 text-rose-400">хоцорсон</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Habits */}
        <section className="card">
          <div className="card-title justify-between">
            <span>🔥 Дадал</span>
            <Link href="/habits" className="flex items-center text-xs text-indigo-400 hover:underline">
              Бүгд <ChevronRightIcon />
            </Link>
          </div>
          {habits.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Дадал үүсгээгүй байна.{" "}
              <Link href="/habits" className="text-indigo-400 hover:underline">
                Эхлүүлэх →
              </Link>
            </p>
          ) : (
            <ul className="space-y-2">
              {habits.map((h) => (
                <li key={h.id} className="flex items-center gap-3">
                  <button
                    onClick={() => onToggleHabit(h)}
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border text-lg transition ${
                      h.done_today
                        ? "border-transparent bg-emerald-500/20"
                        : "border-white/[0.08] hover:border-emerald-400/50"
                    }`}
                  >
                    {h.done_today ? "✓" : h.emoji}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-medium">{h.name}</p>
                    <p className="text-xs text-slate-500">{h.streak} хоног дараалан</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Goals */}
        <section className="card lg:col-span-2">
          <div className="card-title justify-between">
            <span>🎯 Зорилго</span>
            <Link href="/goals" className="flex items-center text-xs text-indigo-400 hover:underline">
              Бүгд <ChevronRightIcon />
            </Link>
          </div>
          {activeGoals.length === 0 ? (
            <p className="py-6 text-center text-sm text-slate-500">
              Идэвхтэй зорилго алга.{" "}
              <Link href="/goals" className="text-indigo-400 hover:underline">
                Зорилго тавих →
              </Link>
            </p>
          ) : (
            <ul className="space-y-4">
              {activeGoals.map((g) => {
                const pct = Math.min(100, Math.round((g.current_value / g.target_value) * 100));
                return (
                  <li key={g.id}>
                    <div className="mb-1.5 flex items-baseline justify-between gap-2">
                      <span className="text-sm font-medium">{g.title}</span>
                      <span className="text-xs tabular-nums text-slate-500">
                        {g.current_value}/{g.target_value} {g.unit ?? ""} · {pct}%
                      </span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Journal */}
        <section className="card">
          <div className="card-title">📔 Өдрийн тэмдэглэл</div>
          {journal ? (
            <div>
              <p className="line-clamp-4 text-sm text-slate-400">{journal.content || journal.title}</p>
              {journal.mood && (
                <p className="mt-2 text-lg">{["😞", "😕", "😐", "🙂", "😄"][journal.mood - 1]}</p>
              )}
              <Link href="/journal" className="btn-ghost mt-4 w-full">
                Засварлах
              </Link>
            </div>
          ) : (
            <div className="py-4 text-center">
              <p className="text-sm text-slate-500">Өнөөдрийн тэмдэглэлээ бичээгүй байна.</p>
              <Link href="/journal" className="btn-primary mt-4 w-full">
                Бичих ✍️
              </Link>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
