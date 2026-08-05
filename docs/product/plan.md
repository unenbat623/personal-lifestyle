# Personal Life OS — Архитектур ба MVP төлөвлөгөө

Огноо: 2026-08-05 · Хувилбар: 1.0

---

## 1. Төслийн нэрийн 10 санал

1. **LifeOS** — энгийн, шууд ойлгомжтой
2. **Aura** — амьдралын ерөнхий байдлыг мэдэрдэг систем
3. **Compass** — чиглэл, зорилгын метафор
4. **Tergel** (Тэргэл) — монгол нэр, бүтэн сар = бүрэн амьдрал
5. **Zam** (Зам) — амьдралын зам, хөгжлийн замнал
6. **Orbit** — өдөр тутмын тойрог, дадал зуршил
7. **Khural** (Хурал) — бүх мэдээлэл нэг дор цуглардаг
8. **DayForge** — өдрөө өөрөө бүтээх
9. **Tsomog** (Цомог) — амьдралын цомог, дурсамж + төлөвлөгөө
10. **NorthStar** — амьдралын алсын хараа, зорилгын од

Санал болгох сонголт: **LifeOS** (техникийн нэр: `personal-life-os`).

---

## 2. Product Vision

> Хэрэглэгчийн амьдралын бүх чухал хэсэг — цаг, ажил, зорилго, эрүүл мэнд, хоол, дасгал, санхүү, мэдлэг, дурсамж — нэг системд уялдаатай хадгалагдаж, AI нь хэрэглэгчийн мэдээлэл дээр үндэслэн **санал болгодог** (шийддэггүй), хэрэглэгч эцсийн шийдвэрийг үргэлж өөрөө гаргадаг Personal Life Operating System.

Гурван тулгуур зарчим:

1. **Нэгдмэл байдал** — өгөгдөл модулиудын хооронд холбогдоно (task ↔ goal ↔ habit ↔ journal ↔ reward).
2. **AI туслах, хэрэглэгч шийднэ** — AI автоматаар устгах, өөрчлөх, нийтлэх, санхүү/эрүүл мэндийн шийдвэр гаргах эрхгүй.
3. **Хувийн өгөгдлийн эзэн нь хэрэглэгч** — export, delete, permission бүрэн хяналт.

---

## 3. Гол хэрэглэгчийн persona

### Persona 1 — "Хөгжих гэсэн залуу мэргэжилтэн" (гол таргет)
- 22–32 нас, хот, оффис/hybrid ажилтай, утас + laptop хэрэглэдэг
- Зорилго: бүтээмж, дадал, биеийн галбир, хуримтлал
- Өвдөлт: 5–6 тусдаа app (calendar, note, budget, fitness) хэрэглэдэг, хоорондоо холбоогүй
- Хэрэгцээ: нэг dashboard, өдрийн AI төлөвлөгөө, streak/reward урамшуулал

### Persona 2 — "Оюутан / суралцагч"
- 18–24 нас, хичээл + part-time, төсөв хязгаартай
- Хэрэгцээ: хичээлийн төлөвлөгөө, суралцах тэмдэглэл, flashcard, багахан төсвийн хяналт

### Persona 3 — "Side-project хийдэг бүтээгч"
- 25–40 нас, үндсэн ажилтай + startup санаа, контент бүтээдэг
- Хэрэгцээ: idea inbox, startup validation, marketing calendar, цагийн менежмент

---

## 4. MVP ба Future Feature-ийн ялгаа

### MVP (Phase 1–2, эхний 3 сар)
| # | Feature |
|---|---------|
| 1 | Authentication (email/password, session, refresh rotation) |
| 2 | Onboarding (алхамчилсан) |
| 3 | Today dashboard |
| 4 | Calendar (day/week/month) |
| 5 | Task CRUD + subtask + checklist + completion note |
| 6 | Reminder notification (in-app + browser push) |
| 7 | Daily journal + өдрийн зураг |
| 8 | Goal management (үндсэн) |
| 9 | Habit tracking + streak |
| 10 | Reward point (үндсэн дүрэм) |
| 11 | Daily review |
| 12 | Энгийн санхүү (орлого/зарлага/төсөв) |
| 13 | Цаг агаар widget |
| 14 | AI daily planner (нэг agent) |
| 15 | File upload (S3/MinIO) |
| 16 | History timeline |
| 17 | Search (full-text) |
| 18 | Responsive PWA |

### Future (Phase 3–8)
- Wardrobe + outfit AI, ingredient scanner + meal AI, workout AI
- Semantic search (pgvector/RAG), knowledge library, book tracker, flashcards
- Startup generator, marketing assistant, 14-day challenge, multi-agent system
- Health module (тусдаа permission давхаргатай), cleaning, templates marketplace
- Google/Apple login, calendar sync, Telegram notification, family/coach role, billing

**Дүрэм:** MVP-ийн 18 feature бүрэн чанартай дуустал future модулийг эхлүүлэхгүй.

---

## 5. System Architecture

Эхний хувилбар: **modular monolith** (микросервис биш) + тусдаа worker.

```text
Next.js (web/PWA) ──► Nginx ──► FastAPI (Core API, modular monolith)
                                  ├── auth / users модуль
                                  ├── tasks / calendar / habits / goals модуль
                                  ├── journal / finance / weather модуль
                                  ├── ai orchestrator (queue-ээр worker руу)
                                  └── notifications модуль
                                  │
        PostgreSQL 16 + pgvector ─┼─ Redis (cache + queue) ─ Worker/Scheduler
        S3/MinIO (files)          └─ External APIs (weather, AI provider)
```

Шийдвэрийн үндэслэл:
- **Modular monolith**: нэг хүний/жижиг багийн хурдтай хөгжүүлэлтэд микросервисийн overhead шаардлагагүй. Модуль бүр domain-аараа тусгаарлагдсан тул дараа нь салгахад бэлэн.
- **Queue-based AI**: AI дуудлага удаан тул бүх AI ажлыг Redis queue → worker-ээр асинхрон гүйцэтгэнэ. API blocking болохгүй.
- **pgvector**: тусдаа vector DB нэмэхгүйгээр semantic search-д хүрэлцэнэ.

---

## 6. Database ERD — үндсэн хүснэгтүүд (MVP)

```text
users ─1:N─ auth_sessions
users ─1:1─ user_profiles, user_preferences
users ─1:N─ tasks ─1:N─ task_subtasks, task_completion_logs
users ─1:N─ calendar_events ─1:N─ calendar_reminders
users ─1:N─ habits ─1:N─ habit_logs
users ─1:N─ goals ─1:N─ goal_milestones
users ─1:N─ journal_entries ─1:N─ journal_media
users ─1:N─ transactions, budgets
users ─1:N─ rewards, point_transactions
users ─1:N─ daily_reviews
users ─1:N─ notifications, notification_preferences
users ─1:N─ files
users ─1:N─ timeline_events (бүх модулиас event бичигдэнэ)
users ─1:N─ ai_conversations ─1:N─ ai_messages; ai_recommendations
weather_snapshots (location-аар кэшлэгдэнэ)
audit_logs
```

Гол холбоос: `tasks.goal_id`, `habits.goal_id`, `calendar_events.task_id`, `point_transactions.source_type/source_id` (polymorphic), `timeline_events.source_type/source_id`.

Бүрэн domain жагсаалт спекийн §29-д — future модулиудын хүснэгтийг тухайн phase-д нь нэмнэ.

---

## 7. Page / Route Structure (web)

```text
/                       Landing / redirect
/login  /register       Auth
/onboarding             Алхамчилсан onboarding
/dashboard              Today dashboard
/calendar               Day/Week/Month
/tasks  /tasks/[id]     Task list + detail
/goals  /goals/[id]
/habits
/journal  /journal/[date]
/finance
/rewards
/reviews/daily  /reviews/weekly
/history                Timeline
/search
/settings/{profile,notifications,security,data}
```

API route бүтэц: спекийн §30-ын `/api/v1/...` хэвээр.

---

## 8. Backend Module Structure

```text
apps/api/app/
├── core/          # config, security, logging, errors
├── db/            # session, base, migrations
├── models/        # SQLAlchemy models (domain-аар файл)
├── schemas/       # Pydantic request/response
├── services/      # business logic (auth_service, task_service, ...)
├── api/
│   ├── deps.py    # авторизацийн dependencies
│   └── v1/        # auth, users, tasks, calendar, habits, goals,
│                  # journal, finance, weather, rewards, reviews,
│                  # timeline, notifications, files, search, ai
├── ai/            # agents/, prompts/, orchestrator, schema validation
└── workers/       # queue consumers (ai jobs, notifications, reports)
```

Дүрэм: router → service → model давхарга; router дотор business logic бичихгүй; бүх validation Pydantic-д төвлөрнө.

---

## 9. AI Agent Architecture

MVP: **Daily Planner Agent + Supervisor validation** хоёр л хэрэгжинэ. Бусад agent-ууд (спекийн §27) ижил interface-ээр Phase 8-д нэмэгдэнэ.

```text
User action ──► AI Orchestrator (FastAPI)
                  ├── context builder (өнөөдрийн task, calendar, weather,
                  │    preferences — зөвхөн шаардлагатай талбарууд)
                  ├── Redis queue ──► Worker ──► AI Provider
                  ├── JSON schema validation + retry + timeout + fallback
                  ├── cost/token logging (ai_job_logs)
                  └── ai_recommendations хүснэгтэд хадгална
User ──► batalna / zasna / ustgana (requires_user_confirmation: true үргэлж)
```

Хатуу дүрэм (спекийн §43): AI хэрэглэгчийн зөвшөөрөлгүйгээр юу ч устгахгүй, өөрчлөхгүй, нийтлэхгүй, long-term memory хадгалахгүй. Бүх AI output structured JSON + schema validation.

Memory (Phase 8): short-term = conversation context, working = идэвхтэй goal/project summary, long-term = хэрэглэгчийн зөвшөөрсөн ai_memories мөрүүд (харах/засах/устгах UI-тай).

---

## 10. Security Architecture

- **Password**: PBKDF2-HMAC-SHA256, 600k давталт, per-user salt (стандарт сан, dependency-гүй)
- **Access token**: JWT HS256, 15 мин; **Refresh token**: opaque 48-byte, DB-д зөвхөн SHA-256 hash, 30 хоног, **rotation + revoke**
- **Session удирдлага**: төхөөрөмж бүр тусдаа session, logout = revoke, бүх төхөөрөмжөөс гаргах боломж
- Transport: HTTPS/TLS only, HSTS; Cookies: httpOnly + Secure + SameSite (production-д refresh token-ийг cookie руу шилжүүлнэ)
- CSRF (cookie ашиглах үед), rate limiting (login/register-д хатуу), account lockout backoff
- File upload: MIME/size validation, signed URL, virus scan (production)
- Sensitive модуль (health, finance, journal): тусдаа permission давхарга, admin ч харах эрхгүй
- Audit logs: login, устгалт, export, permission өөрчлөлт
- Data: export (JSON/ZIP), бүрэн устгах, retention policy; AI provider руу минимум өгөгдөл, PII цэвэрлэлт
- Secrets: зөвхөн env, `SECRET_KEY` production-д default байвал app асахгүй (config validator)

---

## 11. 6 сарын Development Roadmap

| Сар | Phase | Гол гарц |
|-----|-------|----------|
| 1-р сар | Phase 1: Foundation | Monorepo, auth, user profile, DB + migrations, design system, dashboard shell, file upload, logging |
| 2-р сар | Phase 2a: Core | Tasks (бүрэн), Calendar (day/week/month), reminders |
| 3-р сар | Phase 2b: Core | Today dashboard, daily journal + зураг, daily review, history timeline, search, PWA → **MVP beta** |
| 4-р сар | Phase 3: Goals & Habits | Goals, milestones, habits, streaks, rewards, weekly review, энгийн санхүү, цаг агаар |
| 5-р сар | Phase 8 (эхлэл): AI | AI daily planner agent, ai_recommendations UI, queue infra, cost limits |
| 6-р сар | Phase 9: Hardening | Security audit, load test, backup/restore тест, monitoring (Sentry), production deploy, beta хэрэглэгчид |

Phase 4–7 (journal insights, lifestyle, finance AI, health) — 6 сараас хойш.

---

## 12. Эхний Sprint (2 долоо хоног) Task Breakdown

**Sprint goal: ажиллдаг auth + repo суурь** ✅ *(энэ sprint-ийн ихэнх нь энэ commit-д хэрэгжсэн)*

1. ✅ Monorepo scaffold (apps/, packages/, infrastructure/, docs/)
2. ✅ docker-compose: Postgres+pgvector, Redis, MinIO
3. ✅ FastAPI суурь: config (env validation), CORS, health check
4. ✅ DB: SQLAlchemy 2.0, Alembic, users + auth_sessions migration
5. ✅ Auth API: register, login, refresh (rotation), logout, /users/me
6. ✅ Password hashing (PBKDF2) + JWT + session revoke
7. ✅ Backend tests (8 тест: register/login/refresh/logout/authz)
8. ✅ Next.js 15 + Tailwind 4: landing, login, register, dashboard shell
9. ✅ API client (token refresh logic-той)
10. ⬜ CI pipeline (GitHub Actions: lint + test)
11. ⬜ Rate limiting (login/register)
12. ⬜ User profile endpoint + settings хуудас

---

## 13. Production Deployment Plan

1. **Frontend**: Vercel (Next.js native, preview deploys, CDN)
2. **Backend + Worker**: Railway эсвэл Fly.io (Docker image, autoscale-д бэлэн)
3. **DB**: Managed PostgreSQL (Railway/Neon/Supabase) + pgvector extension, өдөр тутмын automated backup + PITR
4. **Redis**: Upstash эсвэл managed Redis
5. **Storage**: Cloudflare R2 (egress үнэгүй) + signed URLs
6. **CI/CD**: GitHub Actions — lint → test → build → migrate → deploy (main branch)
7. **Monitoring**: Sentry (FE+BE), health checks, uptime alert
8. **Domains/TLS**: Cloudflare DNS + автомат TLS
9. Release урсгал: PR → preview → staging → production; migration нь backward-compatible байх дүрэмтэй

---

## 14. Infrastructure Cost Categories (сарын ойролцоо, beta үе)

| Категори | Жишээ | Төсөв |
|----------|-------|-------|
| Frontend hosting | Vercel Hobby/Pro | $0–20 |
| Backend + worker | Railway/Fly | $10–30 |
| Managed Postgres | Neon/Railway | $0–25 |
| Redis | Upstash | $0–10 |
| Object storage | R2 | $0–5 |
| **AI API** | Claude API (хамгийн хувьсах зардал) | $20–200+ (usage limit заавал) |
| Weather API | OpenWeather | $0–10 |
| Monitoring | Sentry | $0–26 |
| Email | Resend/Postmark | $0–15 |
| Domain | — | ~$1 |

Нийт: beta үед **~$30–150/сар**; AI зардал хэрэглэгч тутмын quota-гаар хязгаарлагдана (Free plan limit).

---

## 15. Хамгийн том 10 эрсдэл ба шийдэл

| # | Эрсдэл | Шийдэл |
|---|--------|--------|
| 1 | **Scope creep** — 20+ модуль нэг дор | MVP-ийн 18 feature хатуу түгжих; phase gate дүрэм |
| 2 | **AI зардал хяналтгүй өсөх** | Per-user quota, token logging, cache, жижиг загвар default |
| 3 | **AI буруу/аюултай зөвлөгөө** (эрүүл мэнд, санхүү) | Schema validation, supervisor шалгалт, disclaimer, автомат үйлдэл хориглох, эмч/мэргэжилтэнд хандах сануулга |
| 4 | **Хувийн өгөгдөл алдагдах** | Encryption, тусдаа permission давхарга, audit, минимал AI context, pen-test Phase 9 |
| 5 | **Нэг хүний хөгжүүлэлтийн хурд** | Modular monolith, код үүсгэлтийн стандарт, феазаар багцлах |
| 6 | **Хэрэглэгч 2 долоо хоногт орхих** (habit apps-ийн түгээмэл асуудал) | Onboarding-ийн 7 хоногийн starter plan, reward/streak, daily review-ийн энгийн UX |
| 7 | **Offline/sync зөрчил** | MVP-д зөвхөн unidirectional cache + optimistic update; бүрэн offline-ийг Phase 9-д CRDT/last-write-wins стратегиар |
| 8 | **Notification найдваргүй байдал** | Queue + retry + dead-letter, delivery log, олон суваг fallback |
| 9 | **Migration эвдрэл** | Backward-compatible migration дүрэм, staging дээр rehearsal, backup/restore тест |
| 10 | **Vendor lock-in** (AI, hosting) | Provider-agnostic AI interface давхарга, Docker-д бүрэн ажилладаг локал орчин |

---

*Дараагийн баримтууд: [docs/architecture/](../architecture/), [docs/security/](../security/), [docs/database/](../database/) — phase бүрд нэмэгдэнэ.*
