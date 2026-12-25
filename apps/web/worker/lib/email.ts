import type { Bindings } from "../env";

export const emailEnabled = (env: Bindings) => Boolean(env.RESEND_API_KEY && env.EMAIL_FROM);

export async function sendResetEmail(env: Bindings, email: string, token: string) {
  const query = new URLSearchParams({ email, token });
  const url = `${env.APP_URL.replace(/\/$/, "")}/reset-password?${query}`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${env.RESEND_API_KEY}` },
    signal: AbortSignal.timeout(15_000),
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [email],
      subject: "LifeOS — Нууц үг сэргээх",
      text: `Нууц үгээ дараах холбоосоор орж шинэчилнэ үү (60 минут хүчинтэй):\n\n${url}\n\nХэрэв та энэ хүсэлтийг илгээгээгүй бол үл тоомсорлоно уу.`,
    }),
  });
  if (!response.ok) throw new Error(`Resend answered ${response.status}`);
}
