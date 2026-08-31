"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { logout, type UserOut } from "@/lib/api";
import {
  BookIcon,
  CalendarIcon,
  FlameIcon,
  HomeIcon,
  LogoutIcon,
  NewsIcon,
  SettingsIcon,
  TargetIcon,
  TasksIcon,
} from "@/components/icons";

const NAV = [
  { href: "/dashboard", label: "Өнөөдөр", icon: HomeIcon },
  { href: "/calendar", label: "Календарь", icon: CalendarIcon },
  { href: "/tasks", label: "Ажлууд", icon: TasksIcon },
  { href: "/habits", label: "Дадал", icon: FlameIcon },
  { href: "/goals", label: "Зорилго", icon: TargetIcon },
  { href: "/journal", label: "Тэмдэглэл", icon: BookIcon },
  { href: "/blog", label: "Блог", icon: NewsIcon },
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

  async function onLogout() {
    await logout();
    router.replace("/login");
  }

  return (
    <div className="flex min-h-screen">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-20 hidden w-60 flex-col border-r border-white/[0.06] bg-black/20 p-4 backdrop-blur-xl md:flex">
        <Link href="/dashboard" className="mb-8 flex items-center gap-2.5 px-2">
          <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 text-sm font-bold text-white">
            L
          </span>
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
      <div className="flex-1 pb-20 md:ml-60 md:pb-0">
        <main className="mx-auto max-w-6xl p-4 md:p-8">{children}</main>
      </div>

      {/* Mobile bottom nav */}
      <nav className="fixed inset-x-0 bottom-0 z-20 flex border-t border-white/[0.06] bg-black/40 backdrop-blur-xl md:hidden">
        {NAV.slice(0, 5).map(({ href, label, icon: Ico }) => {
          const active = pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={`flex flex-1 flex-col items-center gap-1 py-2.5 text-[10px] font-medium ${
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
