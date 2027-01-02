"use client";

import { useUser } from "@/lib/useUser";
import { useCallback, useEffect, useState } from "react";
import {
  createTask,
  deleteTask,
  listTasks,
  dateInZone,
  updateTask,
  type Task,
} from "@/lib/api";
import { saved, showError } from "@/lib/errors";
import { CheckIcon, PlusIcon, TrashIcon } from "@/components/icons";

const PRIORITY_LABEL: Record<string, string> = { high: "Яаралтай", medium: "Дунд", low: "Бага" };
const PRIORITY_STYLE: Record<string, string> = {
  high: "border-rose-500/30 text-rose-400",
  medium: "border-amber-500/30 text-amber-400",
  low: "border-sky-500/30 text-sky-400",
};

export default function TasksPage() {
  const user = useUser();
  const [tasks, setTasks] = useState<Task[]>([]);
  const [title, setTitle] = useState("");
  const [priority, setPriority] = useState("medium");
  const [dueDate, setDueDate] = useState("");
  const [showDone, setShowDone] = useState(false);

  const today = dateInZone(user.timezone);
  const reload = useCallback(() => {
    listTasks().then(setTasks).catch(showError);
  }, []);
  useEffect(reload, [reload]);

  async function onCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    if (!(await saved(createTask({ title: title.trim(), priority, due_date: dueDate || null })))) return;
    setTitle("");
    setDueDate("");
    reload();
  }

  async function onToggle(task: Task) {
    const status = task.status === "completed" ? "planned" : "completed";
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    await saved(updateTask(task.id, { status }));
    reload();
  }

  async function onDelete(id: string) {
    if (!confirm("Энэ ажлыг устгах уу?")) return;
    setTasks((prev) => prev.filter((t) => t.id !== id));
    await saved(deleteTask(id), reload);
  }

  const open = tasks.filter((t) => t.status !== "completed" && t.status !== "cancelled");
  const overdue = open.filter((t) => t.due_date && t.due_date < today);
  const todayList = open.filter((t) => t.due_date === today);
  const upcoming = open.filter((t) => t.due_date && t.due_date > today);
  const noDate = open.filter((t) => !t.due_date);
  const done = tasks.filter((t) => t.status === "completed");

  function TaskRow({ task }: { task: Task }) {
    return (
      <li className="group flex items-center gap-3 rounded-xl px-2 py-2.5 transition hover:bg-white/[0.03]">
        <button
          onClick={() => onToggle(task)}
          aria-label={task.status === "completed" ? "Дуусаагүй болгох" : "Дууссан болгох"}
          className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
            task.status === "completed"
              ? "border-indigo-500 bg-indigo-500 text-white"
              : "border-slate-600 hover:border-indigo-400"
          }`}
        >
          {task.status === "completed" && <CheckIcon className="text-[12px]" />}
        </button>
        <span
          className={`flex-1 text-sm ${
            task.status === "completed" ? "text-slate-500 line-through" : ""
          }`}
        >
          {task.title}
        </span>
        {task.due_date && (
          <span className="chip text-slate-400">{task.due_date.slice(5).replace("-", "/")}</span>
        )}
        <span className={`chip ${PRIORITY_STYLE[task.priority]}`}>
          {PRIORITY_LABEL[task.priority]}
        </span>
        <button
          onClick={() => onDelete(task.id)}
          className="text-slate-600 transition hover:text-rose-400 focus-visible:opacity-100 group-hover:opacity-100 pointer-fine:opacity-0"
          aria-label="Устгах"
        >
          <TrashIcon className="text-[16px]" />
        </button>
      </li>
    );
  }

  function Section({ label, items, accent }: { label: string; items: Task[]; accent?: string }) {
    if (items.length === 0) return null;
    return (
      <section className="card">
        <h2 className={`card-title ${accent ?? ""}`}>
          {label} <span className="text-xs font-normal text-slate-500">({items.length})</span>
        </h2>
        <ul>{items.map((t) => <TaskRow key={t.id} task={t} />)}</ul>
      </section>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Ажлууд</h1>

      <form onSubmit={onCreate} className="card flex flex-wrap items-center gap-2 !py-4">
        <input
          className="input min-w-40 flex-1"
          placeholder="Шинэ ажил…"
          maxLength={255}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
        />
        <select
          className="input w-auto"
          value={priority}
          onChange={(e) => setPriority(e.target.value)}
        >
          <option value="high">Яаралтай</option>
          <option value="medium">Дунд</option>
          <option value="low">Бага</option>
        </select>
        <input
          type="date"
          className="input w-auto"
          value={dueDate}
          onChange={(e) => setDueDate(e.target.value)}
        />
        <button type="submit" className="btn-primary">
          <PlusIcon /> Нэмэх
        </button>
      </form>

      {open.length === 0 && done.length === 0 && (
        <p className="py-10 text-center text-slate-500">Ажил алга — эхнийхээ нэмээрэй ✨</p>
      )}

      <Section label="⏰ Хоцорсон" items={overdue} accent="!text-rose-400" />
      <Section label="📌 Өнөөдөр" items={todayList} />
      <Section label="🗓 Удахгүй" items={upcoming} />
      <Section label="📥 Огноогүй" items={noDate} />

      {done.length > 0 && (
        <section className="card">
          <button
            onClick={() => setShowDone(!showDone)}
            className="card-title w-full !mb-0 justify-between"
          >
            <span>✅ Дууссан ({done.length})</span>
            <span className="text-xs text-slate-500">{showDone ? "Нуух" : "Харах"}</span>
          </button>
          {showDone && <ul className="mt-4">{done.map((t) => <TaskRow key={t.id} task={t} />)}</ul>}
        </section>
      )}
    </div>
  );
}
