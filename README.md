# Personal Life OS

AI-д суурилсан хувийн амьдралын удирдлагын систем (Personal Life Operating System).

📄 **Бүрэн төлөвлөгөө**: [docs/product/plan.md](docs/product/plan.md) — vision, persona, MVP scope, архитектур, roadmap, эрсдэлүүд.

## Бүтэц

```text
apps/
  web/        Next.js 15 + TypeScript + Tailwind 4 (PWA-д бэлэн)
  api/        FastAPI + SQLAlchemy 2.0 + Alembic
  worker/     (Phase 5+) queue consumers
  scheduler/  (Phase 5+) cron jobs
  admin/      (Phase 9) admin portal
packages/     shared types, ui, config (нэмэгдэнэ)
infrastructure/  docker, nginx, monitoring, deployment
docs/         architecture, api, database, security, product
```

## Хөгжүүлэлтийн орчин

### Шаардлага
- Node.js 20+, Python 3.9+, Docker (Postgres/Redis/MinIO-д)

### Infrastructure асаах
```bash
cp .env.example .env
docker compose up -d postgres redis minio
```

### Backend (API)
```bash
cd apps/api
python3 -m venv .venv
.venv/bin/pip install -r requirements-dev.txt
.venv/bin/alembic upgrade head        # migrations
.venv/bin/uvicorn app.main:app --reload --port 8000
```

Тест: `.venv/bin/python -m pytest tests -q`

### Frontend (Web)
```bash
cd apps/web
npm install
npm run dev    # http://localhost:3000
```

## Одоогийн байдал (Phase 1)

- ✅ Monorepo scaffold + docker-compose (Postgres+pgvector, Redis, MinIO)
- ✅ Authentication: register / login / refresh (rotation) / logout / me
  - PBKDF2-SHA256 password hashing, JWT access (15 мин), opaque refresh token (hash-аар хадгалагдана, 30 хоног)
- ✅ Alembic migration (`users`, `auth_sessions`)
- ✅ Backend тест 8/8
- ✅ Next.js: landing, login, register, dashboard shell (token refresh-тэй API client)

Дараагийн алхам: CI pipeline, rate limiting, user profile/settings — [plan.md §12](docs/product/plan.md).
