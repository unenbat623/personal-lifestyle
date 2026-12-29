"use client";

import { useCallback, useEffect, useState } from "react";
import { createGoal, deleteGoal, listGoals, updateGoal, type Goal } from "@/lib/api";
import { saved, showError } from "@/lib/errors";
import { PlusIcon, TrashIcon, XIcon } from "@/components/icons";

const CATEGORIES: Record<string, [string, string]> = {
  health: ["💪", "Эрүүл мэнд"],
  career: ["💼", "Карьер"],
  finance: ["💰", "Санхүү"],
  education: ["🎓", "Боловсрол"],
  lifestyle: ["🌿", "Амьдрал"],
  personal: ["⭐️", "Хувь хүн"],
  other: ["📌", "Бусад"],
};

export default function GoalsPage() {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    why: "",
    category: "personal",
    target_value: "100",
    unit: "",
    target_date: "",
  });

  const reload = useCallback(() => {
    listGoals().then(setGoals).catch(showError);
  }, []);
  useEffect(reload, [reload]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!form.title.trim()) return;
    const created = await saved(createGoal({
      title: form.title.trim(),
      why: form.why || null,
      category: form.category,
      target_value: Number(form.target_value) || 100,
      unit: form.unit || null,
      target_date: form.target_date || null,
    }));
    if (!created) return;
    setForm({ title: "", why: "", category: "personal", target_value: "100", unit: "", target_date: "" });
    setShowForm(false);
    reload();
  }

  async function onProgress(goal: Goal, delta: number) {
    const current_value = Math.max(0, Math.min(goal.target_value, goal.current_value + delta));
    const status = current_value >= goal.target_value ? "completed" : "active";
    setGoals((prev) =>
      prev.map((g) => (g.id === goal.id ? { ...g, current_value, status } : g))
    );
    await saved(updateGoal(goal.id, { current_value, status }), reload);
  }

  async function onDelete(id: string) {
    if (!confirm("Энэ зорилгыг устгах уу?")) return;
    setGoals((prev) => prev.filter((g) => g.id !== id));
    await saved(deleteGoal(id), reload);
  }

  const active = goals.filter((g) => g.status !== "completed");
  const completed = goals.filter((g) => g.status === "completed");

  function GoalCard({ g }: { g: Goal }) {
    const pct = Math.min(100, Math.round((g.current_value / g.target_value) * 100));
    const [catEmoji, catLabel] = CATEGORIES[g.category] ?? CATEGORIES.other;
    return (
      <div className="card group">
        <div className="flex items-start justify-between gap-2">
          <span className="chip text-slate-400">
            {catEmoji} {catLabel}
          </span>
          <button
            onClick={() => onDelete(g.id)}
            className="text-slate-600 transition hover:text-rose-400 focus-visible:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0"
            aria-label="Устгах"
          >
            <TrashIcon className="text-[16px]" />
          </button>
        </div>
        <h3 className="mt-3 font-semibold">{g.title}</h3>
        {g.why && <p className="mt-1 line-clamp-2 text-xs text-slate-500">{g.why}</p>}
        <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
          <span className="tabular-nums">
            {g.current_value}/{g.target_value} {g.unit ?? ""}
          </span>
          <span className="font-semibold text-slate-300">{pct}%</span>
        </div>
        <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className={`h-full rounded-full transition-all ${
              g.status === "completed"
                ? "bg-gradient-to-r from-emerald-500 to-teal-400"
                : "bg-gradient-to-r from-indigo-500 to-violet-500"
            }`}
            style={{ width: `${pct}%` }}
          />
        </div>
        {g.status !== "completed" ? (
          <div className="mt-4 flex gap-2">
            <button onClick={() => onProgress(g, 1)} className="btn-ghost flex-1 !py-1.5">
              +1 ахиц
            </button>
            <button onClick={() => onProgress(g, -1)} className="btn-ghost !py-1.5">
              −1
            </button>
          </div>
        ) : (
          <div className="mt-4 flex items-center justify-between gap-2">
            <p className="text-center text-sm font-medium text-emerald-400">🎉 Биелсэн!</p>
            <button onClick={() => onProgress(g, -1)} className="btn-ghost !py-1.5" title="Ахицыг нэгээр буцаах">
              −1
            </button>
          </div>
        )}
        {g.target_date && (
          <p className="mt-3 text-xs text-slate-500">🗓 Дуусах: {g.target_date}</p>
        )}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-3xl font-bold tracking-tight">Зорилго</h1>
        <button onClick={() => setShowForm(!showForm)} className="btn-primary">
          {showForm ? <XIcon /> : <PlusIcon />} {showForm ? "Хаах" : "Шинэ зорилго"}
        </button>
      </div>

      {showForm && (
        <form onSubmit={onCreate} className="card grid gap-3 sm:grid-cols-2">
          <input
            className="input sm:col-span-2"
            placeholder="Зорилго… (ж: 12 ном унших)"
            maxLength={255}
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
          />
          <input
            className="input sm:col-span-2"
            placeholder="Яагаад чухал вэ?"
            value={form.why}
            onChange={(e) => setForm({ ...form, why: e.target.value })}
          />
          <select
            className="input"
            value={form.category}
            onChange={(e) => setForm({ ...form, category: e.target.value })}
          >
            {Object.entries(CATEGORIES).map(([k, [em, label]]) => (
              <option key={k} value={k}>
                {em} {label}
              </option>
            ))}
          </select>
          <input
            type="date"
            className="input"
            value={form.target_date}
            onChange={(e) => setForm({ ...form, target_date: e.target.value })}
          />
          <input
            type="number"
            min="1"
            className="input"
            placeholder="Зорилтот тоо (ж: 12)"
            value={form.target_value}
            onChange={(e) => setForm({ ...form, target_value: e.target.value })}
          />
          <input
            className="input"
            placeholder="Нэгж (ж: ном, кг, км)"
            maxLength={30}
            value={form.unit}
            onChange={(e) => setForm({ ...form, unit: e.target.value })}
          />
          <button type="submit" className="btn-primary sm:col-span-2">
            Зорилго үүсгэх
          </button>
        </form>
      )}

      {goals.length === 0 && !showForm && (
        <p className="py-10 text-center text-slate-500">
          Зорилго алга. Том мөрөөдлөө жижиг алхмуудад хуваая 🎯
        </p>
      )}

      {active.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {active.map((g) => <GoalCard key={g.id} g={g} />)}
        </div>
      )}

      {completed.length > 0 && (
        <>
          <h2 className="pt-2 text-sm font-semibold text-slate-400">✅ Биелсэн ({completed.length})</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {completed.map((g) => <GoalCard key={g.id} g={g} />)}
          </div>
        </>
      )}
    </div>
  );
}
