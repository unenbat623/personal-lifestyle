import Link from "next/link";
import AuthForm from "@/components/AuthForm";

export default function LoginPage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-2xl font-bold">Нэвтрэх</h1>
      <AuthForm mode="login" />
      <p className="text-sm text-slate-500">
        Бүртгэлгүй юу?{" "}
        <Link href="/register" className="underline">
          Бүртгүүлэх
        </Link>
      </p>
    </main>
  );
}
