import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-sm !p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 font-bold text-white">
            L
          </span>
          <h1 className="mt-4 text-2xl font-bold">Бүртгүүлэх</h1>
          <p className="mt-1 text-sm text-slate-500">Амьдралаа цэгцлэх аялал эхэлж байна ✨</p>
        </div>
        <AuthForm mode="register" />
        <p className="mt-6 text-center text-sm text-slate-500">
          Бүртгэлтэй юу?{" "}
          <Link href="/login" className="font-medium text-indigo-400 hover:underline">
            Нэвтрэх
          </Link>
        </p>
      </div>
    </main>
  );
}
