// lib/devto.ts
// dev.to API types and server-side fetch utilities

export interface Article {
  id: number;
  title: string;
  description: string;
  cover_image: string | null;
  social_image: string;
  slug: string;
  path: string;
  url: string;
  readable_publish_date: string;
  published_at: string;
  reading_time_minutes: number;
  positive_reactions_count: number;
  comments_count: number;
  tag_list: string[];
  user: {
    name: string;
    username: string;
    profile_image: string;
  };
}

export interface ArticleDetail extends Article {
  body_html: string;
  body_markdown: string;
}

const BASE_URL = "https://dev.to/api";

export async function getArticles(
  page = 1,
  perPage = 9
): Promise<Article[]> {
  const res = await fetch(
    `${BASE_URL}/articles?page=${page}&per_page=${perPage}&state=rising`,
    {
      next: { revalidate: 3600 }, // 1 цаг кэш хадгалах
    }
  );
  if (!res.ok) throw new Error("dev.to нийтлэлүүдийг татахад алдаа гарлаа");
  return res.json();
}

export async function getArticle(id: number): Promise<ArticleDetail> {
  const res = await fetch(`${BASE_URL}/articles/${id}`, {
    next: { revalidate: 3600 },
  });
  if (!res.ok) throw new Error("Нийтлэл олдсонгүй");
  return res.json();
}

export function formatDate(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString("mn-MN", {
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}
