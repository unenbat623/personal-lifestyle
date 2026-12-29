import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen items-center justify-center p-6">
      <div className="card w-full max-w-sm !p-8">
        <div className="mb-6 text-center">
          <img src="/icon.svg" alt="" className="mx-auto h-14 w-14" />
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
