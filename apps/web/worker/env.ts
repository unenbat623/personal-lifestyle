import type { D1Database, RateLimit } from "@cloudflare/workers-types";

export type Bindings = {
  DB: D1Database;
  AUTH_LIMIT: RateLimit;
  WRITE_LIMIT: RateLimit;
  APP_URL: string;
  /** Required. Signs access tokens; without it nobody can sign in. */
  SECRET_KEY?: string;
  /** Optional: sign in with Google. */
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_TOKEN_KEY?: string;
  /** Optional: password reset emails through resend.com. */
  RESEND_API_KEY?: string;
  EMAIL_FROM?: string;
};

export type UserRow = {
  id: string;
  email: string;
  hashed_password: string | null;
  name: string | null;
  role: "user" | "admin";
  auth_provider: "email" | "google";
  google_id: string | null;
  avatar_url: string | null;
  timezone: string;
  language: string;
  is_active: number;
  created_at: string;
};

export type App = { Bindings: Bindings; Variables: { user: UserRow } };
