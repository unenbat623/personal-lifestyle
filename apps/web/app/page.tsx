import Link from "next/link";

const FEATURES = [
  ["📋", "Ажлууд", "Өдрийн ажлаа priority-гоор цэгцэл"],
  ["🗓", "Календарь", "Сарын төлөвлөгөөгөө нэг дороос"],
  ["🔥", "Дадал", "Streak-ээ хадгалж, дадлаа төлөвшүүл"],
  ["🎯", "Зорилго", "Ахицаа хэмжиж, урагшил"],
  ["📔", "Тэмдэглэл", "Өдөр бүрээ mood-той хамт бичиж үлдээ"],
  ["🌤", "Цаг агаар", "Өдрөө мэдээлэлтэй эхлүүл"],
];

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center p-8">
      <div className="w-full max-w-3xl text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-indigo-500 to-violet-500 text-xl font-bold text-white">
          L
        </span>
        <h1 className="mt-6 text-5xl font-bold tracking-tight">
          Life<span className="bg-gradient-to-r from-indigo-400 to-violet-400 bg-clip-text text-transparent">OS</span>
        </h1>
        <p className="mx-auto mt-4 max-w-md text-slate-400">
          Өдөр тутмын төлөвлөгөө, зорилго, дадал, тэмдэглэлээ нэг дор удирдах
          хувийн амьдралын үйлдлийн систем.
        </p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/register" className="btn-primary !px-8">
            Эхлүүлэх
          </Link>
          <Link href="/login" className="btn-ghost !px-8">
            Нэвтрэх
          </Link>
        </div>
        <div className="mt-14 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {FEATURES.map(([emoji, title, desc]) => (
            <div key={title} className="card !p-4 text-left">
              <span className="text-xl">{emoji}</span>
              <p className="mt-2 text-sm font-semibold">{title}</p>
              <p className="mt-0.5 text-xs text-slate-500">{desc}</p>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}
