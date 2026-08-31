"use client";

import { useRouter } from "next/navigation";
import { useUser } from "@/lib/useUser";
import { logout } from "@/lib/api";
import { LogoutIcon } from "@/components/icons";

export default function SettingsPage() {
  const user = useUser();
  const router = useRouter();

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="max-w-xl space-y-6">
      <h1 className="text-3xl font-bold tracking-tight">Тохиргоо</h1>

      <div className="card space-y-4">
        <h2 className="card-title !mb-0">👤 Профайл</h2>
        <div className="grid gap-3 text-sm">
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Нэр</span>
            <span>{user.name ?? "—"}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Имэйл</span>
            <span>{user.email}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Цагийн бүс</span>
            <span>{user.timezone}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Хэл</span>
            <span>{user.language === "mn" ? "Монгол" : user.language}</span>
          </div>
          <div className="flex justify-between border-b border-white/[0.05] pb-3">
            <span className="text-slate-400">Албан ёсны эрх</span>
            <span className={`font-semibold ${user.role === "admin" ? "text-amber-400" : "text-slate-200"}`}>
              {user.role === "admin" ? "Админ (Admin)" : "Хэрэглэгч (User)"}
            </span>
          </div>
          <div className="flex justify-between">
            <span className="text-slate-400">Нэвтрэх хэлбэр</span>
            <span className="text-slate-200">
              {user.auth_provider === "google" ? "Google OAuth" : "Имэйл / Нууц үг"}
            </span>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title">🔐 Session</h2>
        <p className="mb-4 text-sm text-slate-500">
          Гарах товч дарахад энэ төхөөрөмжийн session хүчингүй болно.
        </p>
        <button onClick={onLogout} className="btn-ghost text-rose-400 hover:!bg-rose-500/10">
          <LogoutIcon /> Гарах
        </button>
      </div>

      <p className="text-center text-xs text-slate-600">
        LifeOS v0.2 · Phase 2 — Core Productivity
      </p>
    </div>
  );
}
