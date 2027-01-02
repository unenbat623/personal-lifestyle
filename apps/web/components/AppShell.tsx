"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { logout, type UserOut } from "@/lib/api";
import { ERROR_EVENT, showError } from "@/lib/errors";
import {
  BookIcon,
  CalendarIcon,
  FlameIcon,
  HomeIcon,
  LogoutIcon,
  SettingsIcon,
  TargetIcon,
  TasksIcon,
  XIcon,
} from "@/components/icons";

const NAV = [
  { href: "/dashboard", label: "Өнөөдөр", icon: HomeIcon },
  { href: "/daily", label: "Бүртгэл", icon: BookIcon },
  { href: "/calendar", label: "Календарь", icon: CalendarIcon },
  { href: "/tasks", label: "Ажлууд", icon: TasksIcon },
  { href: "/habits", label: "Дадал", icon: FlameIcon },
  { href: "/goals", label: "Зорилго", icon: TargetIcon },
  { href: "/journal", label: "Тэмдэглэл", icon: BookIcon },
  { href: "/settings", label: "Тохиргоо", icon: SettingsIcon },
];

export default function AppShell({
  user,
  children,
}: {
  user: UserOut;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const [error, setError] = useState("");

  useEffect(() => {
    const onError = (e: Event) => setError((e as CustomEvent<string>).detail);
    window.addEventListener(ERROR_EVENT, onError);
    return () => window.removeEventListener(ERROR_EVENT, onError);
  }, []);
  useEffect(() => setError(""), [pathname]);

  async function onLogout() {
    try { await logout(); router.replace("/login"); } catch (err) { showError(err); }
  }

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-white/[0.06] bg-black/20 p-4 backdrop-blur-xl md:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 px-2">
          <img src="/icon.svg" alt="" className="h-9 w-9" />
          <span className="text-base font-bold tracking-tight">LifeOS</span>
        </Link>
        <nav className="flex flex-1 flex-col gap-1">
          {NAV.map(({ href, label, icon: Ico }) => {
            const active = pathname.startsWith(href);
            return (
              <Link
                key={href}
                href={href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-gradient-to-r from-indigo-500/20 to-violet-500/10 text-white"
                    : "text-slate-400 hover:bg-white/[0.04] hover:text-slate-200"
                }`}
              >
                <Ico className={`text-[18px] ${active ? "text-indigo-400" : ""}`} />
                {label}
              </Link>
            );
          })}
        </nav>
        <div className="border-t border-white/[0.06] pt-3">
          <div className="mb-3 flex items-center gap-3 px-2">
            {user.avatar_url ? (
              <img
                src={user.avatar_url}
                alt={user.name ?? "Avatar"}
                className="h-9 w-9 rounded-full object-cover ring-1 ring-white/20"
              />
            ) : (
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-tr from-indigo-600 to-violet-500 text-xs font-bold text-white uppercase">
                {(user.name ?? user.email)[0]}
              </div>
            )}
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <p className="truncate text-sm font-medium">{user.name ?? "Хэрэглэгч"}</p>
                {user.role === "admin" && (
                  <span className="rounded-md bg-amber-500/20 px-1.5 py-0.5 text-[10px] font-semibold text-amber-400">
                    Admin
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-500">{user.email}</p>
            </div>
          </div>
          <button
            onClick={onLogout}
            className="flex w-full items-center gap-3 rounded-xl px-3 py-2 text-sm text-slate-400 transition hover:bg-white/[0.04] hover:text-slate-200"
          >
            <LogoutIcon className="text-[18px]" />
            Гарах
          </button>
        </div>
      </aside>

      {/* Content */}
      <div className="min-w-0 flex-1 pb-[calc(5rem_+_env(safe-area-inset-bottom))] md:ml-60 md:pb-0">
        <header className="flex items-center justify-between px-4 pt-[calc(1rem_+_env(safe-area-inset-top))] md:hidden">
          <Link href="/dashboard" className="flex items-center gap-2">
            <img src="/icon.svg" alt="" className="h-8 w-8" />
            <span className="font-bold tracking-tight">LifeOS</span>
          </Link>
          <Link href="/settings" aria-label="Тохиргоо" className="flex h-11 w-11 items-center justify-center text-slate-400">
            <SettingsIcon className="text-[22px]" />
          </Link>
        </header>
        <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
      </div>

      {error && (
        <div
          role="alert"
          className="fixed inset-x-4 bottom-24 z-50 mx-auto flex max-w-md items-center gap-3 rounded-xl border border-rose-500/40 bg-[#1c1220] px-4 py-3 text-sm text-rose-200 shadow-xl md:bottom-6"
        >
          <span className="flex-1">{error}</span>
          <button onClick={() => setError("")} aria-label="Хаах" className="p-1">
            <XIcon />
          </button>
        </div>
      )}

      {/* Mobile bottom nav */}
      <nav aria-label="Үндсэн цэс" className="fixed inset-x-0 bottom-0 z-20 flex overflow-x-auto border-t border-white/[0.06] bg-black/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden">
        {NAV.filter(n=>n.href!=="/settings").map(({ href, label, icon: Ico }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={`flex min-w-[52px] flex-1 flex-col items-center gap-1 px-1 py-2.5 text-[10px] font-medium ${
                active ? "text-indigo-400" : "text-slate-500"
              }`}
            >
              <Ico className="text-[20px]" />
              {label}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
