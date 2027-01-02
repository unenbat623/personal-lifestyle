"use client";

import { useUser } from "@/lib/useUser";
import { useCallback, useEffect, useState } from "react";
import { showError } from "@/lib/errors";
import {
  ApiError,
  getJournal,
  listJournal,
  dateInZone,
  upsertJournal,
  type JournalEntry,
} from "@/lib/api";

const MOODS = ["😞", "😕", "😐", "🙂", "😄"];

export default function JournalPage() {
  const user = useUser();
  const [date, setDate] = useState(dateInZone(user.timezone));
  const [entries, setEntries] = useState<JournalEntry[]>([]);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [gratitude, setGratitude] = useState("");
  const [mood, setMood] = useState<number | null>(null);
  // Saving is possible only once the stored entry is on screen, so it cannot be overwritten unseen.
  const [loaded, setLoaded] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  const reloadList = useCallback(() => {
    listJournal(30).then(setEntries).catch(showError);
  }, []);
  useEffect(reloadList, [reloadList]);

  useEffect(() => {
    let current = true;
    setSavedAt(null);
    setLoaded(false);
    getJournal(date)
      .catch((err) => {
        if (err instanceof ApiError && err.status === 404) return null;
        throw err;
      })
      .then((e) => {
        if (!current) return;
        setTitle(e?.title ?? "");
        setContent(e?.content ?? "");
        setGratitude(e?.gratitude ?? "");
        setMood(e?.mood ?? null);
        setDirty(false);
        setLoaded(true);
      })
      .catch((err) => current && showError(err));
    return () => {
      current = false;
    };
  }, [date]);

  function openDate(next: string) {
    if (!next || next === date) return;
    if (dirty && !confirm("Хадгалаагүй өөрчлөлт алга болно. Үргэлжлүүлэх үү?")) return;
    setDate(next);
  }

  async function onSave() {
    setSaving(true);
    try {
      await upsertJournal(date, {
        title: title || null,
        content,
        mood,
        gratitude: gratitude || null,
      });
      setSavedAt(new Date().toLocaleTimeString("mn-MN", { hour: "2-digit", minute: "2-digit" }));
      setDirty(false);
      reloadList();
    } catch (err) {
      showError(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Өдрийн тэмдэглэл</h1>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card space-y-4 lg:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <input
              type="date"
              className="input w-auto"
              value={date}
              max={dateInZone(user.timezone)}
              onChange={(e) => openDate(e.target.value)}
            />
            <div className="flex gap-1.5">
              {MOODS.map((m, i) => (
                <button
                  key={m}
                  disabled={!loaded}
                  aria-label={`Сэтгэл санаа ${i + 1}/5`}
                  onClick={() => {
                    setMood(mood === i + 1 ? null : i + 1);
                    setDirty(true);
                  }}
                  className={`flex h-10 w-10 items-center justify-center rounded-xl border text-xl transition ${
                    mood === i + 1
                      ? "border-indigo-400 bg-indigo-500/20 scale-110"
                      : "border-white/[0.07] opacity-60 hover:opacity-100"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>
          </div>

          <input
            className="input text-base font-semibold"
            placeholder="Гарчиг (заавал биш)"
            value={title}
            disabled={!loaded}
            maxLength={255}
            onChange={(e) => {
              setTitle(e.target.value);
              setDirty(true);
            }}
          />
          <textarea
            className="input min-h-48 resize-y"
            placeholder="Өнөөдөр юу болов? Юу бодож байна?…"
            value={content}
            disabled={!loaded}
            onChange={(e) => {
              setContent(e.target.value);
              setDirty(true);
            }}
          />
          <textarea
            className="input min-h-20 resize-y"
            placeholder="🙏 Талархаж буй зүйлс…"
            value={gratitude}
            disabled={!loaded}
            onChange={(e) => {
              setGratitude(e.target.value);
              setDirty(true);
            }}
          />
          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-500">{savedAt && `Хадгалсан · ${savedAt}`}</span>
            <button onClick={onSave} disabled={saving || !loaded} className="btn-primary">
              {saving ? "Хадгалж байна…" : "Хадгалах"}
            </button>
          </div>
        </div>

        <div className="card h-fit">
          <h2 className="card-title">🗂 Сүүлийн тэмдэглэлүүд</h2>
          {entries.length === 0 ? (
            <p className="py-4 text-center text-sm text-slate-500">Тэмдэглэл алга</p>
          ) : (
            <ul className="space-y-1">
              {entries.map((e) => (
                <li key={e.id}>
                  <button
                    onClick={() => openDate(e.date)}
                    className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left transition hover:bg-white/[0.04] ${
                      e.date === date ? "bg-white/[0.05]" : ""
                    }`}
                  >
                    <span className="text-lg">{e.mood ? MOODS[e.mood - 1] : "📄"}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm">{e.title || e.content || "…"}</span>
                      <span className="text-xs text-slate-500">{e.date}</span>
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
