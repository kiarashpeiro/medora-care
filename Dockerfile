# syntax=docker/dockerfile:1
# ─────────────────────────────────────────────────────────────────────────────
# Medora Care — production image (PostgreSQL-backed)
# Multi-stage build; the app runs `next start` and applies migrations on boot.
# ─────────────────────────────────────────────────────────────────────────────

FROM node:22-slim AS base
# Prisma query engines need OpenSSL on debian slim
RUN apt-get update -y \
    && apt-get install -y --no-install-recommends openssl ca-certificates \
    && rm -rf /var/lib/apt/lists/*
WORKDIR /app
ENV NEXT_TELEMETRY_DISABLED=1

# ── Dependencies ─────────────────────────────────────────────────────────────
FROM base AS deps
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund

# ── Build ────────────────────────────────────────────────────────────────────
FROM base AS build
COPY --from=deps /app/node_modules ./node_modules
COPY . .
# The container image targets PostgreSQL (schema swap; local dev keeps SQLite)
RUN cp prisma/schema.postgres.prisma prisma/schema.prisma \
    && rm -f prisma/schema.postgres.prisma
# Dummy URL for schema validation during generate/build — no DB is contacted
ENV DATABASE_URL="postgresql://build:build@localhost:5432/build"
RUN npx prisma generate \
    && npm run build

# ── Runtime ──────────────────────────────────────────────────────────────────
FROM base AS runner
ENV NODE_ENV=production \
    PORT=3000 \
    APP_URL=http://localhost:3000
WORKDIR /app
RUN groupadd --system --gid 1001 nodejs \
    && useradd --system --uid 1001 --gid nodejs medora

COPY --from=deps /app/node_modules ./node_modules
COPY --from=build /app/.next ./.next
COPY --from=build /app/public ./public
COPY --from=build /app/prisma ./prisma
COPY package.json next.config.mjs ./

RUN mkdir -p public/uploads backups dev-emails dev-sms \
    && chown -R medora:nodejs /app
USER medora

EXPOSE 3000

# On boot: apply migrations, seed once (seed skips if admin already exists), start
CMD ["sh", "-c", "npx prisma migrate deploy && node prisma/seed.mjs && exec npx next start -p ${PORT}"]
