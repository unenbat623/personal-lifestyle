// components/blog/FeaturedCard.tsx
// teamBlog-ийн Card_4 компонентын хувилбар – featured/hero нийтлэл

import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/devto";
import { formatDate } from "@/lib/devto";
import TagBadge from "./TagBadge";

export default function FeaturedCard({ article }: { article: Article }) {
  const href = `/blog/${article.id}-${article.slug}`;
  const coverImg = article.cover_image ?? article.social_image;

  return (
    <Link href={href} className="group block">
      <div className="card p-0 overflow-hidden transition hover:border-indigo-500/40 hover:shadow-xl hover:shadow-indigo-500/10">
        <div className="grid md:grid-cols-2 gap-0">
          {/* Cover image */}
          <div className="relative h-64 md:h-80 w-full overflow-hidden bg-white/[0.04]">
            {coverImg ? (
              <Image
                src={coverImg}
                alt={article.title}
                fill
                priority
                sizes="(max-width: 768px) 100vw, 50vw"
                className="object-cover transition duration-500 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-6xl">
                📝
              </div>
            )}
            {/* Featured badge */}
            <div className="absolute top-3 left-3">
              <span className="rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 px-3 py-1 text-xs font-semibold text-white shadow">
                ✨ Онцлох
              </span>
            </div>
          </div>

          {/* Content */}
          <div className="flex flex-col justify-center gap-4 p-6 md:p-8">
            {/* Tags */}
            {article.tag_list.length > 0 && (
              <div className="flex flex-wrap gap-1.5">
                {article.tag_list.slice(0, 3).map((tag) => (
                  <TagBadge key={tag} tag={tag} />
                ))}
              </div>
            )}

            {/* Title */}
            <h2 className="text-xl font-bold leading-snug text-slate-50 group-hover:text-indigo-300 transition line-clamp-3">
              {article.title}
            </h2>

            {/* Description */}
            {article.description && (
              <p className="text-sm text-slate-400 line-clamp-3">
                {article.description}
              </p>
            )}

            {/* Author + meta */}
            <div className="flex items-center gap-3 border-t border-white/[0.06] pt-4">
              {article.user.profile_image && (
                <Image
                  src={article.user.profile_image}
                  alt={article.user.name}
                  width={36}
                  height={36}
                  className="rounded-full ring-1 ring-white/20"
                />
              )}
              <div className="min-w-0">
                <p className="text-sm font-medium text-slate-200">
                  {article.user.name}
                </p>
                <p className="text-xs text-slate-500">
                  {formatDate(article.published_at)} ·{" "}
                  {article.reading_time_minutes} мин унших ·{" "}
                  ❤️ {article.positive_reactions_count}
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
