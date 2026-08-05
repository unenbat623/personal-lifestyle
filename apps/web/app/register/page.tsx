import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function RegisterPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-2xl font-bold">Бүртгүүлэх</h1>
      <AuthForm mode="register" />
      <p className="text-sm text-slate-500">
        Бүртгэлтэй юу?{" "}
        <Link href="/login" className="underline">
          Нэвтрэх
        </Link>
      </p>
    </main>
  );
}
