/**
 * Sessions: server-side, HttpOnly + Secure + SameSite=Lax cookies, hashed tokens.
 * Separate scopes for customer vs admin so a customer cookie can never hit admin.
 */
import { cookies, headers } from "next/headers";
import { prisma } from "@/lib/db";
import { generateToken, sha256 } from "@/lib/crypto";
import { getSetting } from "@/lib/settings";

export type Scope = "customer" | "admin";
const COOKIE = (scope: Scope) => (scope === "admin" ? "mc_admin_session" : "mc_session");

export async function createSession(userId: string, scope: Scope): Promise<void> {
  const token = generateToken(32);
  const h = await headers();
  const lifetimeHours =
    scope === "admin"
      ? Number(await getSetting<number>("security.adminSessionHours") ?? 8)
      : Number(await getSetting<number>("security.sessionDays") ?? 14) * 24;
  await prisma.session.create({
    data: {
      tokenHash: sha256(token),
      userId,
      ip: clientIpFromHeaders(h),
      userAgent: h.get("user-agent") ?? null,
      expiresAt: new Date(Date.now() + lifetimeHours * 3600_000),
    },
  });
  const jar = await cookies();
  jar.set(COOKIE(scope), token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: lifetimeHours * 3600,
  });
}

export async function getSessionUser(scope: Scope) {
  const jar = await cookies();
  const token = jar.get(COOKIE(scope))?.value;
  if (!token) return null;
  const session = await prisma.session.findUnique({
    where: { tokenHash: sha256(token) },
    include: { user: true },
  });
  if (!session || session.revokedAt || session.expiresAt < new Date()) return null;
  if (!session.user.isActive) return null;
  if (scope === "admin" && session.user.role !== "ADMIN") return null;
  return session.user;
}

export async function destroySession(scope: Scope): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE(scope))?.value;
  if (token) {
    await prisma.session.updateMany({
      where: { tokenHash: sha256(token) },
      data: { revokedAt: new Date() },
    });
  }
  jar.delete(COOKIE(scope));
}

export async function destroyAllSessions(userId: string): Promise<void> {
  await prisma.session.updateMany({ where: { userId }, data: { revokedAt: new Date() } });
}

export async function requireCustomer() {
  const user = await getSessionUser("customer");
  if (!user) throw new Error("UNAUTHENTICATED");
  return user;
}

export async function requireAdmin() {
  const user = await getSessionUser("admin");
  if (!user || user.role !== "ADMIN") throw new Error("FORBIDDEN");
  return user;
}

export function clientIpFromHeaders(h: Headers): string {
  // The app is only reachable through our local TLS proxy, which OVERWRITES
  // (never appends to) X-Forwarded-For with the real socket address. So the
  // last entry is the only trustworthy value — client-supplied chains are
  // overwritten and can't spoof anything. Direct loopback = local check.
  const xff = h.get("x-forwarded-for");
  if (xff) {
    const last = xff.split(",").pop()?.trim() || "";
    return last.replace(/^::ffff:/, "") || "0.0.0.0";
  }
  return h.get("x-real-ip") || "0.0.0.0";
}
