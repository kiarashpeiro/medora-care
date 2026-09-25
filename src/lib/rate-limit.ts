/** Rate limiting backed by the database (works on SQLite dev / Postgres prod). */
import { prisma } from "@/lib/db";

export type RateResult = { allowed: boolean; remaining: number; retryAfterSec?: number };

export async function rateLimit(
  key: string,
  limit: number,
  windowSec: number
): Promise<RateResult> {
  const since = new Date(Date.now() - windowSec * 1000);
  const count = await prisma.loginAttempt.count({
    where: { kind: `rate:${key}`, createdAt: { gte: since } },
  });
  if (count >= limit) {
    const oldest = await prisma.loginAttempt.findFirst({
      where: { kind: `rate:${key}`, createdAt: { gte: since } },
      orderBy: { createdAt: "asc" },
    });
    const retryAfterSec = oldest
      ? Math.max(1, Math.ceil((oldest.createdAt.getTime() + windowSec * 1000 - Date.now()) / 1000))
      : windowSec;
    return { allowed: false, remaining: 0, retryAfterSec };
  }
  await prisma.loginAttempt.create({
    data: { kind: `rate:${key}`, identifier: "", success: true },
  });
  return { allowed: true, remaining: limit - count - 1 };
}

/** Periodic cleanup of rate-limit rows so the table doesn't grow unbounded. */
export async function cleanupRateLimits(olderThanHours = 24): Promise<void> {
  await prisma.loginAttempt.deleteMany({
    where: { kind: { startsWith: "rate:" }, createdAt: { lt: new Date(Date.now() - olderThanHours * 3600_000) } },
  });
}
