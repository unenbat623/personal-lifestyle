"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { fetchMe, logout, type UserOut } from "@/lib/api";

export default function DashboardPage() {
  const router = useRouter();
  const [user, setUser] = useState<UserOut | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch(() => router.replace("/login"))
      .finally(() => setLoading(false));
  }, [router]);

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <p className="text-slate-500">Ачааллаж байна…</p>
      </main>
    );
  }

  if (!user) return null;

  return (
    <main className="mx-auto max-w-3xl p-8">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">
          Сайн уу, {user.name ?? user.email} 👋
        </h1>
        <button
          onClick={onLogout}
          className="rounded-lg border border-slate-300 px-4 py-2 text-sm hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Гарах
        </button>
      </div>
      <div className="mt-8 rounded-xl border border-slate-200 p-6 dark:border-slate-700">
        <h2 className="font-semibold">Today Dashboard</h2>
        <p className="mt-2 text-sm text-slate-500">
          Phase 2-т энд өнөөдрийн task, calendar, habit, цаг агаарын widget-үүд
          орно. Одоогоор authentication бүрэн ажиллаж байна.
        </p>
      </div>
    </main>
  );
}
