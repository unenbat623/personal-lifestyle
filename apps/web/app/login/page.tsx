import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-sm !p-8">
        <div className="mb-6 text-center">
          <span className="mx-auto flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br from-indigo-500 to-violet-500 font-bold text-white">
            L
          </span>
          <h1 className="mt-4 text-2xl font-bold">Тавтай морил 👋</h1>
          <p className="mt-1 text-sm text-slate-500">LifeOS-д нэвтэрнэ үү</p>
        </div>
        <AuthForm mode="login" />
        <p className="mt-6 text-center text-sm text-slate-500">
          Бүртгэлгүй юу?{" "}
          <Link href="/register" className="font-medium text-indigo-400 hover:underline">
            Бүртгүүлэх
          </Link>
        </p>
      </div>
    </main>
  );
}
