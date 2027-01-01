# Personal Life OS

AI-д суурилсан хувийн амьдралын удирдлагын систем (Personal Life Operating System).

📄 **Бүрэн төлөвлөгөө**: [docs/product/plan.md](docs/product/plan.md) — vision, persona, MVP scope, архитектур, roadmap, эрсдэлүүд.

## Бүтэц

Вэб ба API нэг Cloudflare Worker дээр ажиллана (vinext, Hono, D1).

```text
apps/web/
  app/, components/, lib/   Next.js + TypeScript + Tailwind 4
  worker/                   API (Hono): /api/v1/*, /health
  migrations/               D1 schema
  test/                     API тест
docs/                       төлөвлөгөө
```

## Хөгжүүлэлтийн орчин

Node.js 22+ хэрэгтэй. Бүх командыг `apps/web` дотор ажиллуулна.

```bash
cd apps/web
npm install
cp .env.example .dev.vars     # SECRET_KEY-д `openssl rand -hex 32`-ийн үр дүнг бичнэ
npm run db:migrate:local
npm run dev                   # http://localhost:5173
npm test
```

## Production

1. `npx wrangler d1 create personal-lifestyle`, id-г `wrangler.jsonc`-д бичнэ
2. `npm run db:migrate`
3. `npm run deploy`
4. `npx wrangler secret put SECRET_KEY` (заавал, 32+ тэмдэгт; үүнгүйгээр хэн ч нэвтэрч чадахгүй)

Нэмэлт түлхүүрүүд (`.env.example`):

- `GOOGLE_CLIENT_ID` — Google-ээр нэвтрэх. OAuth client-ийн "Authorized JavaScript origins"-д сайтын хаягийг нэмнэ.
- `RESEND_API_KEY`, `EMAIL_FROM` — нууц үг сэргээх имэйл. Эдгээргүй бол хуудас "тохируулагдаагүй" гэж хэлнэ.

Админ болгох (эхлээд сайтаар бүртгүүлнэ):

```bash
npx wrangler d1 execute DB --remote --command "UPDATE users SET role = 'admin' WHERE email = 'you@example.com'"
```

Дараагийн алхам: [plan.md §12](docs/product/plan.md).

## Өдрийн бүртгэл болон Google синк

2027 оны хөгжүүлэлтийн аудит, шинэ боломжууд, production тохиргоо болон үлдсэн ажлууд: [Daily Life 2027](docs/product/daily-life-2027.md). Google өгөгдөл синк нь нэвтрэлтийн Google OAuth-оос тусдаа зөвшөөрөл шаарддаг. /daily хуудас нь Google холболтгүй үед ч ажиллана.
