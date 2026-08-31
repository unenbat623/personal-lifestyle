"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { forgotPassword } from "@/lib/api";

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const initialEmail = searchParams.get("email") || "";
  const [email, setEmail] = useState(initialEmail);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetToken, setResetToken] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const res = await forgotPassword(email);
      setSuccess(true);
      if (res.reset_token) {
        setResetToken(res.reset_token);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Хүсэлт амжилтгүй боллоо");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="card w-full max-w-sm !p-8">
      <div className="mb-6 text-center">
        <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 font-bold text-white">
          🔑
        </span>
        <h1 className="mt-4 text-2xl font-bold">Нууц үг сэргээх</h1>
        <p className="mt-1 text-sm text-slate-400">
          Бүртгэлтэй имэйл хаягаа оруулна уу
        </p>
      </div>

      {success ? (
        <div className="flex flex-col gap-4">
          <div className="rounded-xl bg-emerald-500/10 p-4 text-sm text-emerald-300">
            <p className="font-medium">✅ Сэргээх холбоос бэлэн боллоо!</p>
            <p className="mt-1 text-xs text-slate-400">
              Та доорх товч дээр дарж шинэ нууц үгээ тохируулна уу.
            </p>
          </div>
          <Link
            href={`/reset-password?email=${encodeURIComponent(email)}&token=${encodeURIComponent(
              resetToken || ""
            )}`}
            className="btn-primary flex items-center justify-center text-center"
          >
            Шинэ нууц үг тохируулах 👉
          </Link>
          <Link
            href="/login"
            className="text-center text-sm text-slate-400 hover:text-white"
          >
            Нэвтрэх рүү буцах
          </Link>
        </div>
      ) : (
        <form onSubmit={onSubmit} className="flex flex-col gap-3">
          <input
            className="input"
            type="email"
            placeholder="Бүртгэлтэй имэйл хаяг"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            autoFocus
          />
          {error && (
            <p className="rounded-xl bg-rose-500/10 px-3 py-2 text-sm text-rose-400">
              {error}
            </p>
          )}
          <button type="submit" disabled={loading} className="btn-primary mt-1">
            {loading ? "Илгээж байна…" : "Үргэлжлүүлэх"}
          </button>
          <p className="mt-4 text-center text-sm text-slate-500">
            Нууц үгээ санасан уу?{" "}
            <Link href="/login" className="font-medium text-indigo-400 hover:underline">
              Нэвтрэх
            </Link>
          </p>
        </form>
      )}
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <Suspense fallback={<div className="text-slate-400">Түр хүлээнэ үү...</div>}>
        <ForgotPasswordForm />
      </Suspense>
    </main>
  );
}
