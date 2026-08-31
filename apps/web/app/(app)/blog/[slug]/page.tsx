// app/(app)/blog/[slug]/page.tsx
// Нийтлэлийн дэлгэрэнгүй хуудас – Server Component
// teamBlog-ийн blog/[id].jsx-ийн хувилбар

import { getArticle, formatDate } from "@/lib/devto";
import Image from "next/image";
import Link from "next/link";
import TagBadge from "@/components/blog/TagBadge";
import type { Metadata } from "next";

interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const id = parseInt(slug.split("-")[0], 10);
  try {
    const article = await getArticle(id);
    return {
      title: `${article.title} | LifeOS Блог`,
      description: article.description,
    };
  } catch {
    return { title: "Нийтлэл | LifeOS" };
  }
}

export default async function BlogDetailPage({ params }: Props) {
  const { slug } = await params;
  const id = parseInt(slug.split("-")[0], 10);

  let article;
  try {
    article = await getArticle(id);
  } catch {
    return (
      <div className="flex flex-col items-center justify-center py-32 text-slate-500">
        <span className="text-5xl mb-4">😕</span>
        <p className="text-lg mb-4">Нийтлэл олдсонгүй</p>
        <Link href="/blog" className="btn-ghost">
          ← Жагсаалт руу буцах
        </Link>
      </div>
    );
  }

  const coverImg = article.cover_image ?? article.social_image;

  return (
    <div className="mx-auto max-w-3xl space-y-8">
      {/* Back link */}
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-300 transition"
      >
        ← Блог руу буцах
      </Link>

      {/* Cover image */}
      {coverImg && (
        <div className="relative h-72 w-full overflow-hidden rounded-2xl">
          <Image
            src={coverImg}
            alt={article.title}
            fill
            priority
            sizes="800px"
            className="object-cover"
          />
        </div>
      )}

      {/* Header */}
      <div className="space-y-4">
        {/* Tags */}
        {article.tag_list.length > 0 && (
          <div className="flex flex-wrap gap-1.5">
            {article.tag_list.map((tag) => (
              <TagBadge key={tag} tag={tag} />
            ))}
          </div>
        )}

        {/* Title */}
        <h1 className="text-3xl font-bold leading-tight text-slate-50">
          {article.title}
        </h1>

        {/* Author + meta row */}
        <div className="flex items-center gap-3 border-b border-white/[0.06] pb-5">
          {article.user.profile_image && (
            <Image
              src={article.user.profile_image}
              alt={article.user.name}
              width={40}
              height={40}
              className="rounded-full ring-1 ring-white/20"
            />
          )}
          <div>
            <p className="text-sm font-medium text-slate-200">
              {article.user.name}
            </p>
            <p className="text-xs text-slate-500">
              {formatDate(article.published_at)} ·{" "}
              {article.reading_time_minutes} мин унших ·{" "}
              ❤️ {article.positive_reactions_count} ·{" "}
              💬 {article.comments_count}
            </p>
          </div>
          <div className="ml-auto">
            <a
              href={article.url}
              target="_blank"
              rel="noopener noreferrer"
              className="btn-ghost text-xs"
            >
              dev.to дээр харах ↗
            </a>
          </div>
        </div>
      </div>

      {/* Body HTML – dev.to-оос ирсэн агуулга */}
      <div
        className="prose prose-invert prose-sm max-w-none
          prose-headings:text-slate-100 prose-headings:font-bold
          prose-p:text-slate-300 prose-p:leading-relaxed
          prose-a:text-indigo-400 prose-a:no-underline hover:prose-a:underline
          prose-code:text-violet-300 prose-code:bg-white/[0.06] prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded
          prose-pre:bg-white/[0.04] prose-pre:border prose-pre:border-white/[0.06]
          prose-img:rounded-xl prose-img:border prose-img:border-white/[0.06]
          prose-strong:text-slate-100
          prose-blockquote:border-l-indigo-500 prose-blockquote:text-slate-400"
        dangerouslySetInnerHTML={{ __html: article.body_html }}
      />

      {/* Footer */}
      <div className="border-t border-white/[0.06] pt-6 flex justify-between items-center">
        <Link href="/blog" className="btn-ghost">
          ← Жагсаалт руу буцах
        </Link>
        <a
          href={article.url}
          target="_blank"
          rel="noopener noreferrer"
          className="btn-primary"
        >
          dev.to дээр унших ↗
        </a>
      </div>
    </div>
  );
}
