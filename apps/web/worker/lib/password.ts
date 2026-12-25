import { timingSafeEqual } from "node:crypto";

// Workers' Web Crypto accepts at most 100,000 PBKDF2 iterations. The count is stored with
// each hash so it can be raised later without breaking existing passwords.
const ITERATIONS = 100_000;

async function derive(password: string, salt: Uint8Array<ArrayBuffer>, iterations: number) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  return Buffer.from(await crypto.subtle.deriveBits({ name: "PBKDF2", hash: "SHA-256", salt, iterations }, key, 256));
}

export async function hashPassword(password: string) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const digest = await derive(password, salt, ITERATIONS);
  return `pbkdf2-sha256$${ITERATIONS}$${Buffer.from(salt).toString("base64")}$${digest.toString("base64")}`;
}

/** Does the same work when there is no stored hash, so timing does not reveal which emails exist. */
export async function verifyPassword(password: string, stored: string | null | undefined) {
  const [, iterations, salt, digest] = (stored ?? `pbkdf2-sha256$${ITERATIONS}$AAAAAAAAAAAAAAAAAAAAAA==$`).split("$");
  const actual = await derive(password, Uint8Array.from(Buffer.from(salt, "base64")), Number(iterations));
  const expected = Buffer.from(digest, "base64");
  return expected.length === actual.length && timingSafeEqual(actual, expected);
}
