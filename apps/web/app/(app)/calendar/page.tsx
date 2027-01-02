"use client";

import { useUser } from "@/lib/useUser";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  listJournal,
  listTasks,
  dateInZone,
  updateTask,
  type JournalEntry,
  type Task,
} from "@/lib/api";
import { saved, showError } from "@/lib/errors";
import { CheckIcon, ChevronLeftIcon, ChevronRightIcon } from "@/components/icons";

const MONTHS = [
  "1-р сар", "2-р сар", "3-р сар", "4-р сар", "5-р сар", "6-р сар",
  "7-р сар", "8-р сар", "9-р сар", "10-р сар", "11-р сар", "12-р сар",
];
const DAY_HEADERS = ["Да", "Мя", "Лх", "Пү", "Ба", "Бя", "Ня"];

function fmt(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

export default function CalendarPage() {
  const user = useUser();
  const today = dateInZone(user.timezone);
  const [cursor, setCursor] = useState(() => {
    const [year,month] = today.split("-").map(Number);
    return new Date(year, month - 1, 1);
  });
  const [selected, setSelected] = useState(today);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [journal, setJournal] = useState<JournalEntry[]>([]);

  useEffect(() => {
    listTasks().then(setTasks).catch(showError);
    listJournal(100).then(setJournal).catch(showError);
  }, []);

  const tasksByDate = useMemo(() => {
    const map: Record<string, Task[]> = {};
    for (const t of tasks) {
      if (t.due_date) (map[t.due_date] ??= []).push(t);
    }
    return map;
  }, [tasks]);

  const journalDates = useMemo(() => new Set(journal.map((e) => e.date)), [journal]);

  const cells = useMemo(() => {
    const year = cursor.getFullYear();
    const month = cursor.getMonth();
    const first = new Date(year, month, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday-first
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const list: (string | null)[] = Array(startOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) list.push(fmt(new Date(year, month, d)));
    while (list.length % 7 !== 0) list.push(null);
    return list;
  }, [cursor]);

  const selectedTasks = tasksByDate[selected] ?? [];
  const selectedJournal = journal.find((e) => e.date === selected);

  async function onToggle(task: Task) {
    const status = task.status === "completed" ? "planned" : "completed";
    setTasks((prev) => prev.map((t) => (t.id === task.id ? { ...t, status } : t)));
    await saved(updateTask(task.id, { status }), () =>
      setTasks((prev) => prev.map((t) => (t.id === task.id ? task : t)))
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Календарь</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card lg:col-span-2">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-lg font-semibold">
              {cursor.getFullYear()} · {MONTHS[cursor.getMonth()]}
            </h2>
            <div className="flex gap-2">
              <button
                className="btn-ghost !px-2.5"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() - 1, 1))}
              >
                <ChevronLeftIcon />
              </button>
              <button
                className="btn-ghost"
                onClick={() => {
                  const n = new Date();
                  setCursor(new Date(n.getFullYear(), n.getMonth(), 1));
                  setSelected(today);
                }}
              >
                Өнөөдөр
              </button>
              <button
                className="btn-ghost !px-2.5"
                onClick={() => setCursor(new Date(cursor.getFullYear(), cursor.getMonth() + 1, 1))}
              >
                <ChevronRightIcon />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1.5">
            {DAY_HEADERS.map((d) => (
              <div key={d} className="py-1 text-center text-xs font-medium text-slate-500">
                {d}
              </div>
            ))}
            {cells.map((dateStr, i) =>
              dateStr === null ? (
                <div key={`e${i}`} />
              ) : (
                <button
                  key={dateStr}
                  onClick={() => setSelected(dateStr)}
                  className={`flex aspect-square flex-col items-center justify-start rounded-xl border p-1.5 transition ${
                    selected === dateStr
                      ? "border-indigo-400/60 bg-indigo-500/15"
                      : dateStr === today
                        ? "border-indigo-500/30 bg-white/[0.04]"
                        : "border-transparent hover:bg-white/[0.04]"
                  }`}
                >
                  <span
                    className={`text-sm ${
                      dateStr === today ? "font-bold text-indigo-400" : "text-slate-300"
                    }`}
                  >
                    {Number(dateStr.slice(8))}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center justify-center gap-0.5">
                    {(tasksByDate[dateStr] ?? []).slice(0, 3).map((t) => (
                      <span
                        key={t.id}
                        className={`h-1.5 w-1.5 rounded-full ${
                          t.status === "completed" ? "bg-emerald-400" : "bg-indigo-400"
                        }`}
                      />
                    ))}
                    {journalDates.has(dateStr) && <span className="text-[9px]">📔</span>}
                  </span>
                </button>
              )
            )}
          </div>
        </div>

        <div className="card h-fit">
          <h2 className="card-title">📅 {selected}</h2>
          {selectedTasks.length === 0 && !selectedJournal ? (
            <p className="py-4 text-center text-sm text-slate-500">Энэ өдөрт бичлэг алга</p>
          ) : (
            <div className="space-y-4">
              {selectedTasks.length > 0 && (
                <ul className="space-y-1">
                  {selectedTasks.map((t) => (
                    <li key={t.id} className="flex items-center gap-3 rounded-xl px-2 py-2 hover:bg-white/[0.03]">
                      <button
                        onClick={() => onToggle(t)}
                        className={`flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition ${
                          t.status === "completed"
                            ? "border-indigo-500 bg-indigo-500 text-white"
                            : "border-slate-600 hover:border-indigo-400"
                        }`}
                      >
                        {t.status === "completed" && <CheckIcon className="text-[12px]" />}
                      </button>
                      <span
                        className={`text-sm ${t.status === "completed" ? "text-slate-500 line-through" : ""}`}
                      >
                        {t.title}
                      </span>
                    </li>
                  ))}
                </ul>
              )}
              {selectedJournal && (
                <div className="rounded-xl bg-white/[0.03] p-3">
                  <p className="text-xs font-medium text-slate-400">📔 Тэмдэглэл</p>
                  <p className="mt-1 line-clamp-3 text-sm text-slate-300">
                    {selectedJournal.title || selectedJournal.content}
                  </p>
                  <Link href="/journal" className="mt-2 inline-block text-xs text-indigo-400 hover:underline">
                    Дэлгэрэнгүй →
                  </Link>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
