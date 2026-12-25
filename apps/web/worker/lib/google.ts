import type { Bindings } from "../env";
import { fail } from "./http";

export type GoogleProfile = { sub: string; email: string; name?: string; picture?: string };

export async function verifyGoogleToken(env: Bindings, idToken: string): Promise<GoogleProfile> {
  if (!env.GOOGLE_CLIENT_ID) fail(503, "Google нэвтрэлт тохируулагдаагүй байна");
  let response: Response;
  try {
    response = await fetch(`https://oauth2.googleapis.com/tokeninfo?id_token=${encodeURIComponent(idToken)}`, {
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    fail(400, "Google сервертэй холбогдоход алдаа гарлаа");
  }
  if (!response.ok) fail(400, "Google token хүчингүй байна");
  const token = (await response.json()) as Record<string, string | undefined>;
  if (token.iss !== "accounts.google.com" && token.iss !== "https://accounts.google.com") {
    fail(400, "Google token баталгаажаагүй эх сурвалжтай байна");
  }
  // A token that Google issued to another site must not open an account here.
  if (token.aud !== env.GOOGLE_CLIENT_ID) fail(400, "Google token хүчингүй байна");
  if (String(token.email_verified) !== "true") fail(400, "Google имэйл хаяг баталгаажаагүй байна");
  if (!token.sub || !token.email) fail(400, "Google профайлаас имэйл олдсонгүй");
  return { sub: token.sub, email: token.email.toLowerCase(), name: token.name, picture: token.picture };
}
