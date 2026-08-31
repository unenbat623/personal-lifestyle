// app/(app)/blog/page.tsx
// Blog жагсаалтын хуудас – Server Component
// teamBlog-ийн index.js + blog.jsx-ийн нэгдсэн хувилбар

import { getArticles } from "@/lib/devto";
import FeaturedCard from "@/components/blog/FeaturedCard";
import LoadMoreButton from "@/components/blog/LoadMoreButton";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Блог | LifeOS",
  description: "Хөгжил, технологи, амьдралын хэв маягийн сонирхолтой нийтлэлүүд",
};

export default async function BlogPage() {
  const articles = await getArticles(1, 10);

  if (!articles || articles.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-slate-500">
        <span className="text-5xl mb-4">📭</span>
        <p className="text-lg">Нийтлэл олдсонгүй</p>
      </div>
    );
  }

  const [featured, ...rest] = articles;

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="space-y-1">
        <h1 className="text-2xl font-bold tracking-tight text-slate-50">
          📰 Блог
        </h1>
        <p className="text-sm text-slate-500">
          dev.to платформаас эмхэтгэсэн хөгжил, амьдрал, технологийн нийтлэлүүд
        </p>
      </div>

      {/* Featured article */}
      <FeaturedCard article={featured} />

      {/* Grid section title */}
      <div className="flex items-center gap-3">
        <h2 className="text-sm font-semibold text-slate-400 tracking-wide uppercase">
          Бусад нийтлэлүүд
        </h2>
        <div className="flex-1 h-px bg-white/[0.06]" />
      </div>

      {/* Load more grid – Client Component handles pagination */}
      <LoadMoreButton initialArticles={rest} initialPage={1} />
    </div>
  );
}
