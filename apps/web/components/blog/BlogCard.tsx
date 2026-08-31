// components/blog/BlogCard.tsx
// teamBlog-ийн Card компонентын TypeScript/Next.js 15 хувилбар

import Link from "next/link";
import Image from "next/image";
import type { Article } from "@/lib/devto";
import { formatDate } from "@/lib/devto";
import TagBadge from "./TagBadge";

export default function BlogCard({ article }: { article: Article }) {
  const href = `/blog/${article.id}-${article.slug}`;
  const coverImg = article.cover_image ?? article.social_image;

  return (
    <Link href={href} className="group block h-full">
      <div className="card flex h-full flex-col gap-3 p-0 overflow-hidden transition hover:border-indigo-500/40 hover:shadow-lg hover:shadow-indigo-500/5">
        {/* Cover image */}
        <div className="relative h-48 w-full overflow-hidden bg-white/[0.04]">
          {coverImg ? (
            <Image
              src={coverImg}
              alt={article.title}
              fill
              sizes="(max-width: 768px) 100vw, 400px"
              className="object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full items-center justify-center text-4xl">
              📝
            </div>
          )}
        </div>

        {/* Content */}
        <div className="flex flex-1 flex-col gap-2 p-4 pt-0">
          {/* Tags */}
          {article.tag_list.length > 0 && (
            <div className="flex flex-wrap gap-1">
              {article.tag_list.slice(0, 2).map((tag) => (
                <TagBadge key={tag} tag={tag} />
              ))}
            </div>
          )}

          {/* Title */}
          <h3 className="text-sm font-semibold leading-snug text-slate-100 line-clamp-2 group-hover:text-indigo-300 transition">
            {article.title}
          </h3>

          {/* Description */}
          {article.description && (
            <p className="text-xs text-slate-500 line-clamp-2 flex-1">
              {article.description}
            </p>
          )}

          {/* Meta */}
          <div className="mt-auto flex items-center justify-between border-t border-white/[0.06] pt-3">
            <div className="flex items-center gap-2">
              {article.user.profile_image && (
                <Image
                  src={article.user.profile_image}
                  alt={article.user.name}
                  width={20}
                  height={20}
                  className="rounded-full"
                />
              )}
              <span className="text-xs text-slate-500">{article.user.name}</span>
            </div>
            <div className="flex items-center gap-2 text-xs text-slate-600">
              <span>{article.reading_time_minutes} мин</span>
              <span>·</span>
              <span>❤️ {article.positive_reactions_count}</span>
            </div>
          </div>
        </div>
      </div>
    </Link>
  );
}
