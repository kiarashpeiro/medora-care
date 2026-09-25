# Medora Care — پلتفرم فروشگاهی پزشکی، فیزیوتراپی و آرایشی

A production-oriented Iranian (RTL, Persian-first) e-commerce platform for medical,
physiotherapy, rehabilitation and cosmetics products, with a full administration
panel, visual page builder, CMS, and pluggable integrations.

> **Working brand**: "Medora Care" is temporary. Store name, logo, colors, fonts,
> texts, menus — everything visible — is changeable from the admin panel without
> touching code.

## Technology stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, server actions) + TypeScript |
| UI | React 19, Tailwind CSS 3, Vazirmatn font, RTL-first |
| Database | SQLite (dev) / PostgreSQL (production) via Prisma |
| Validation | Zod (all server-side input + admin-defined forms) |
| Passwords | Argon2id (`@node-rs/argon2`), scrypt fallback — never plaintext/reversible |
| Email | Nodemailer SMTP (admin-configurable; dev fallback writes `dev-emails/`) |
| Jobs | `node-cron` via Next instrumentation (Asia/Tehran) |
| Tests | Vitest (money, pricing, security, inventory race, payment idempotency) |

## Quick start (development)

```bash
npm install
cp .env.example .env        # adjust if needed; dev defaults work out of the box
npm run setup               # prisma migrate + seed (admin, pages, shipping, samples)
npm run dev                 # http://localhost:3000
```

Default admin (created once by seed, **change it immediately** in Admin → حساب مدیر):
`admin@medora.local` / `Medora#Admin1`

In development, SMS codes are **not sent** — they are written to `dev-sms/<phone>-*.txt`
and logged to the console. Emails are written to `dev-emails/` until SMTP is configured.

## Test & type-check

```bash
npm run test        # unit + race-condition + idempotency tests
npm run typecheck   # tsc --noEmit
```

## Production build

```bash
npm run build
npm start
```

> **OneDrive note**: if this project lives inside a OneDrive-synced folder, the
> `.next` build directory can be corrupted mid-build (`EINVAL: readlink`).
> Exclude the project from sync, or build from a non-synced copy.

## Environment variables

See `.env.example` for the full annotated list. Key principles:

- **Secrets never enter the browser bundle.** SMS/SMTP/payment credentials live in
  env vars or the admin panel (admin values are masked in the UI and redacted in
  audit logs).
- Money is stored as **integer minor units (Rial)** everywhere. Display in
  Toman/Rial is a presentation-layer setting (`currency.*`).
- Never commit `.env`.

### Integration placeholders (deliberate — no fake credentials)

| Integration | Status |
|---|---|
| SMS: SMS.ir / Payam-Resan / Melipayamak | Adapter implemented per public API shape; enable with real credentials via Admin → درگاه پرداخت و پیامک. `dev` provider logs instead of sending. |
| Payment (Shaparak-connected PSP) | **Pluggable `PaymentProvider` interface.** Shaparak is the network, not an API — the exact PSP adapter (Zarinpal, Sep, Mellat, …) is implemented against the provider's *official* documentation once the merchant obtains credentials. A local `sandbox` adapter simulates the hosted-gateway redirect for development. Card data **never** touches this server. |
| Shipping: Iran Post | Rate-table engine fully admin-configurable today; `iran_post` adapter activates only with official API docs + credentials (configurable fallback cost). |
| SMTP | Admin-configurable; dev fallback writes files. |
| Object storage | `local` driver (validated uploads); S3-compatible env placeholders. |
| Analytics | ID configurable in Admin → تنظیمات; no tracking by default. |

## Architecture

Modular monolith (`src/lib/*` modules with clear boundaries):

```
auth/sessions/otp · catalog · inventory · cart · checkout · orders
payments · shipping · taxes · discounts · gift-cards · cms/page-builder
theme · seo · blog · notifications · backups · audit · settings registry
```

Key guarantees:

- **Server-side truth**: prices, discounts, stock, totals, shipping, tax and
  payment status are always recomputed server-side. The client never supplies money.
- **No overselling**: stock reservation happens in a DB transaction with atomic
  guarded decrements (`tests/inventory.test.ts`).
- **Idempotent payments**: callbacks verify server-side; `PaymentAttempt.authority`
  is unique and settlement converts reserved→sold exactly once
  (`finalizeOrderPayment`), safe on replayed callbacks.
- **Inventory privacy**: customers see availability labels only (موجود/ناموجود);
  exact quantities are admin-only.
- **Audit log**: admin actions recorded with actor, before/after (secrets redacted),
  IP and user-agent.
- **Draft → preview → publish → versions → rollback** for all CMS pages; the
  production site never changes until publish.
- **Page-builder safety**: custom HTML blocks are sanitized (no script execution).

## Cron jobs (Asia/Tehran)

| Job | Schedule | Config |
|---|---|---|
| Daily sales report email | admin-set time (default 23:30) | `email.dailyReport*` |
| Automated DB backup | admin-set time (default 03:00) | `backup.*`, retention 7+ |
| Housekeeping (OTP/cart/rate-limit cleanup, stale order expiry) | every 30 min | — |

Backups are written to `backups/` — in production point this at independent
storage (object storage) and encrypt at rest.

## Admin panel (`/admin`)

پیشخوان · سفارش‌ها · محصولات (ویژگی‌ها، تنوع‌ها، تصاویر، فیلدهای سفارشی) ·
دسته‌بندی/برند/ویژگی · انبار · مشتریان · کد تخفیف · کارت هدیه · صفحات و صفحه‌ساز ·
منوها · بنرها · مجله · ارسال و مالیات · ایمیل و اطلاع‌رسانی · درگاه پرداخت و پیامک ·
تنظیمات (برند، تم، زبان، ارز) · گزارش رخدادها · پشتیبان‌گیری · حساب مدیر

The admin can change checkout fields, customer fields, product attributes,
availability labels, password policy, currency display, theme tokens (colors,
fonts, radii, shadows), SEO defaults, email templates and cookie-policy text —
all without code.

## Full VPS deployment guide

For a complete step-by-step walkthrough (server hardening, Docker, Nginx, HTTPS, backups, updates) see [DEPLOY-VPS.md](DEPLOY-VPS.md).

## Docker deployment

The repo ships with a production-grade Docker setup (app + PostgreSQL):

```bash
# 1. Prepare secrets
cp .env.docker.example .env.docker   # edit: set POSTGRES_PASSWORD, APP_SECRET, ADMIN_PASSWORD, APP_URL
#    (docker compose reads the regular .env file — merge the values there, or use --env-file .env.docker)

# 2. Build & start
docker compose up -d --build

# 3. Watch boot (migrations apply, seed runs once)
docker compose logs -f app
```

The site is on `http://localhost:3000` (change with `APP_PORT`). Data lives in
named volumes (`pgdata`, `uploads`, `backups`) so `docker compose down` is safe.

What happens on container boot:
1. `prisma migrate deploy` applies `prisma/migrations/0001_init` (PostgreSQL DDL).
2. `node prisma/seed.mjs` creates the admin + system pages **once** (it skips if an
   admin already exists).
3. `next start` serves the app; cron jobs (daily report, backups, housekeeping)
   start with the process.

Notes:
- The image is built against the **PostgreSQL** schema (`prisma/schema.postgres.prisma`
  is swapped in at build time). Local development outside Docker keeps SQLite — no
  changes needed.
- Regenerate the migration after schema changes:
  `npx prisma migrate diff --from-empty --to-schema-datamodel prisma/schema.postgres.prisma --script > prisma/migrations/0001_init/migration.sql`
- Uploads (`public/uploads`) and backups (`backups`) are volumes; mount object
  storage in production instead of local volumes.
- Health endpoints: `GET /api/health` (app) and the built-in Postgres healthcheck.
- Set `APP_URL` to the real public URL — it is used for payment callbacks and emails.

## Deployment (production)

1. **Database**: create PostgreSQL, set `DATABASE_URL=postgres://…`
   (schema in `prisma/schema.postgres.prisma` — copy over `schema.prisma` or use
   Prisma's provider switch), then `npx prisma migrate deploy && npm run db:seed`.
2. **Secrets**: set strong `APP_SECRET`, `SECRETS_ENCRYPTION_KEY`; configure the
   PSP/SMS/SMTP via env or admin panel.
3. **Build & run**: `npm run build && npm start` behind a reverse proxy with HTTPS
   (HSTS and security headers are set in `next.config.mjs`).
4. **Domain/HTTPS**: point the domain, terminate TLS (Let's Encrypt or managed LB).
5. **Backups**: verify `backups/` lands on independent storage; monitor
   Admin → پشتیبان‌گیری.
6. **Monitoring**: `GET /api/health` for uptime checks (checks DB connectivity);
   failed jobs/payments/SMS/email appear in logs and the dashboard.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `EINVAL: readlink … .next` during build | OneDrive sync — move project out of the synced folder (see above). |
| `EPERM … query_engine-windows.dll.node` during build | Stop running `next dev/start` processes first (`taskkill /F /IM node.exe`). |
| OTP not arriving | Dev provider writes to `dev-sms/`; configure a real provider in Admin → درگاه پرداخت و پیامک. |
| Emails not sending | No SMTP configured → files in `dev-emails/`. Configure SMTP in Admin. |
| Payment gateway error | `sandbox` adapter is development-only; implement the PSP adapter with official credentials. |
