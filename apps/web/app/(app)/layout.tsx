"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import AppShell from "@/components/AppShell";
import { ApiError, fetchMe, type UserOut } from "@/lib/api";
import { UserContext } from "@/lib/UserContext";

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<UserOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetchMe()
      .then(setUser)
      .catch((err) => {
        // Being offline does not end the session.
        if (err instanceof ApiError && err.status === 401) router.replace("/login");
        else setFailed(true);
      })
      .finally(() => setLoading(false));
  }, [router]);

  if (loading) {
    return (
      <main className="flex min-h-screen items-center justify-center">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-indigo-500 border-t-transparent" />
      </main>
    );
  }

  if (failed) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
        <p className="text-slate-300">Сервертэй холбогдож чадсангүй. Интернэтээ шалгана уу.</p>
        <button onClick={() => window.location.reload()} className="btn-primary">
          Дахин оролдох
        </button>
      </main>
    );
  }

  if (!user) return null;

  return (
    <UserContext.Provider value={user}>
      <AppShell user={user}>{children}</AppShell>
    </UserContext.Provider>
  );
}
