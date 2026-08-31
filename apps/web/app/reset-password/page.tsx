"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { resetPassword } from "@/lib/api";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const emailParam = searchParams.get("email") || "";
  const tokenParam = searchParams.get("token") || "";

  const [email, setEmail] = useState(emailParam);
  const [token, setToken] = useState(tokenParam);
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("Нууц үг хоорондоо таарахгүй байна");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await resetPassword(email, token, newPassword);
      setSuccess(true);
      setTimeout(() => {
        router.push("/login");
      }, 2500);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Нууц үг солиход алдаа гарлаа");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card w-full max-w-sm !p-8">
      <div className="mb-6 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 font-bold text-white">
          🔒
        </span>
        <h1 className="mt-4 text-2xl font-bold">Шинэ нууц үг</h1>
        <p className="mt-1 text-sm text-slate-400">
          Шинэ нууц үгээ оруулна уу
        </p>
      </div>

      {success ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300 text-center">
            <p className="font-medium">✅ Нууц үг амжилттай солигдлоо!</p>
            <p className="mt-1 text-xs text-slate-400">
              Нэвтрэх хуудас руу шилжиж байна…
            </p>
          </div>
          <Link
            href="/login"
            className="btn-primary flex items-center justify-center text-center"
          >
            Нэвтрэх 👉
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <input
            className="input"
            type="email"
            placeholder="Имэйл"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />
          <input
            className="input"
            type="text"
            placeholder="Сэргээх токен"
            value={token}
            onChange={(e) => setToken(e.target.value)}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Шинэ нууц үг (8+ тэмдэгт)"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={8}
            maxLength={128}
            required
          />
          <input
            className="input"
            type="password"
            placeholder="Шинэ нууц үгээ давтах"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            minLength={8}
            maxLength={128}
            required
          />
          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
              {error}
            </p>
          )}
          <button type="submit" disabled={loading} className="btn-primary mt-1">
            {loading ? "Хадгалж байна…" : "Нууц үг шинэчлэх"}
          </button>
          <p className="mt-4 text-center text-sm text-slate-500">
            <Link href="/login" className="font-medium text-indigo-400 hover:underline">
              Буцах
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Suspense fallback={<div className="text-slate-400">Түр хүлээнэ үү...</div>}>
        <ResetPasswordForm />
      </Suspense>
    </main>
  );
}
