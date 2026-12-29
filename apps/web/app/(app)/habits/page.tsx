"use client";

import { useCallback, useEffect, useState } from "react";
import { createHabit, deleteHabit, listHabits, toggleHabit, type Habit } from "@/lib/api";
import { saved, showError } from "@/lib/errors";
import { PlusIcon, TrashIcon } from "@/components/icons";

const EMOJIS = ["✅", "🏃", "📚", "💧", "🧘", "🏋️", "🥗", "😴", "✍️", "🎸", "🧹", "💊"];
const DAY_LABELS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

export default function HabitsPage() {
  const [habits, setHabits] = useState<Habit[]>([]);
  const [name, setName] = useState("");
  const [emoji, setEmoji] = useState("✅");

  const reload = useCallback(() => {
    listHabits().then(setHabits).catch(showError);
  }, []);
  useEffect(reload, [reload]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    if (!(await saved(createHabit({ name: name.trim(), emoji })))) return;
    setName("");
    reload();
  }

  async function onToggleDay(habit: Habit, date: string) {
    const updated = await saved(toggleHabit(habit.id, date));
    if (updated) setHabits((prev) => prev.map((h) => (h.id === habit.id ? updated.value : h)));
  }

  async function onDelete(id: string) {
    if (!confirm("Энэ дадлыг тэмдэглэгээтэй нь хамт устгах уу?")) return;
    setHabits((prev) => prev.filter((h) => h.id !== id));
    await saved(deleteHabit(id), reload);
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Дадал зуршил</h1>

      <form onSubmit={onCreate} className="card flex flex-wrap items-center gap-2 !py-4">
        <div className="flex gap-1">
          {EMOJIS.slice(0, 6).map((e) => (
            <button
              key={e}
              type="button"
              onClick={() => setEmoji(e)}
              className={`flex h-9 w-9 items-center justify-center rounded-xl border text-lg transition ${
                emoji === e ? "border-indigo-400 bg-indigo-500/20" : "border-white/[0.08]"
              }`}
            >
              {e}
            </button>
          ))}
        </div>
        <input
          className="input min-w-40 flex-1"
          placeholder="Шинэ дадал… (ж: Өглөө бүр гүйх)"
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          <PlusIcon /> Нэмэх
        </button>
      </form>

      {habits.length === 0 ? (
        <p className="py-10 text-center text-slate-500">
          Дадал алга. Жижигхэн зүйлээс эхэлье — өдөрт 10 минут ч хангалттай 🌱
        </p>
      ) : (
        <div className="space-y-3">
          {habits.map((h) => {
            const weekDone = h.week.filter((d) => d.done).length;
            return (
              <div key={h.id} className="card group flex flex-wrap items-center gap-4">
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/[0.05] text-xl">
                  {h.emoji}
                </span>
                <div className="min-w-32 flex-1">
                  <p className="font-medium">{h.name}</p>
                  <p className="text-xs text-slate-500">
                    🔥 {h.streak} хоног дараалан · энэ 7 хоногт {weekDone}/{h.target_per_week}
                  </p>
                </div>
                <div className="flex gap-1.5">
                  {h.week.map((d, i) => {
                    const jsDay = new Date(d.date + "T00:00:00").getDay();
                    return (
                      <button
                        key={d.date}
                        onClick={() => onToggleDay(h, d.date)}
                        title={d.date}
                        className={`flex h-9 w-9 flex-col items-center justify-center rounded-lg border text-[10px] font-medium transition ${
                          d.done
                            ? "border-transparent bg-gradient-to-b from-emerald-500/30 to-emerald-500/10 text-emerald-300"
                            : "border-white/[0.07] text-slate-500 hover:border-emerald-400/40"
                        } ${i === 6 ? "ring-1 ring-indigo-400/40" : ""}`}
                      >
                        {DAY_LABELS[(jsDay + 6) % 7]}
                        <span className="text-xs">{d.done ? "✓" : "·"}</span>
                      </button>
                    );
                  })}
                </div>
                <button
                  onClick={() => onDelete(h.id)}
                  className="text-slate-600 transition hover:text-rose-400 focus-visible:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0"
                  aria-label="Устгах"
                >
                  <TrashIcon className="text-[16px]" />
                </button>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
