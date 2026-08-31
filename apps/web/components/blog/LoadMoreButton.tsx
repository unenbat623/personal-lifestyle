"use client";
// components/blog/LoadMoreButton.tsx
// Client Component – pagination, "Цааш үзэх" товч

import { useState, useTransition } from "react";
import type { Article } from "@/lib/devto";
import BlogCard from "./BlogCard";

interface Props {
  initialArticles: Article[];
  initialPage: number;
}

export default function LoadMoreButton({ initialArticles, initialPage }: Props) {
  const [articles, setArticles] = useState<Article[]>(initialArticles);
  const [page, setPage] = useState(initialPage);
  const [hasMore, setHasMore] = useState(true);
  const [isPending, startTransition] = useTransition();

  async function loadMore() {
    const nextPage = page + 1;
    startTransition(async () => {
      try {
        const res = await fetch(
          `https://dev.to/api/articles?page=${nextPage}&per_page=9&state=rising`
        );
        const data: Article[] = await res.json();
        if (data.length === 0) {
          setHasMore(false);
          return;
        }
        setArticles((prev) => [...prev, ...data]);
        setPage(nextPage);
      } catch {
        // silent error
      }
    });
  }

  return (
    <>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {articles.map((article) => (
          <BlogCard key={article.id} article={article} />
        ))}
      </div>

      {hasMore && (
        <div className="mt-8 flex justify-center">
          <button
            onClick={loadMore}
            disabled={isPending}
            className="btn-ghost px-8 py-3 disabled:opacity-50"
          >
            {isPending ? (
              <span className="flex items-center gap-2">
                <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
                Ачааллаж байна...
              </span>
            ) : (
              "Цааш үзэх →"
            )}
          </button>
        </div>
      )}
    </>
  );
}
