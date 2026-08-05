import Link from "next/link";

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold tracking-tight">Personal Life OS</h1>
      <p className="max-w-md text-center text-slate-500 dark:text-slate-400">
        Өдөр тутмын төлөвлөгөө, зорилго, дадал, эрүүл мэнд, санхүүгээ нэг дор
        удирдах AI-д суурилсан систем.
      </p>
      <div className="flex gap-4">
        <Link
          href="/login"
          className="rounded-lg bg-slate-900 px-6 py-2.5 font-medium text-white hover:bg-slate-700 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
        >
          Нэвтрэх
        </Link>
        <Link
          href="/register"
          className="rounded-lg border border-slate-300 px-6 py-2.5 font-medium hover:bg-slate-100 dark:border-slate-600 dark:hover:bg-slate-800"
        >
          Бүртгүүлэх
        </Link>
      </div>
    </main>
  );
}
