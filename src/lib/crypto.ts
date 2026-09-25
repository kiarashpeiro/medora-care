import { prisma } from "@/lib/db";
import { createHash, createHmac, randomBytes, randomInt, scrypt, timingSafeEqual } from "crypto";
import { promisify } from "util";
import { env } from "@/lib/env";

const scryptAsync = promisify(scrypt);

/**
 * Password hashing. Prefers Argon2id (@node-rs/argon2, memory-hard).
 * Falls back to scrypt (also memory-hard) if the native module is unavailable.
 * Format is self-describing: "argon2id$..." or "scrypt$...".
 */
export async function hashPassword(password: string): Promise<string> {
  try {
    const mod = await import("@node-rs/argon2");
    return await mod.hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1 });
  } catch {
    const salt = randomBytes(16).toString("hex");
    const N = 16384, r = 8, p = 1;
    const key = (await (scryptAsync as (p: string, s: string, k: number, o: object) => Promise<Buffer>)(password, salt, 64, { N, r, p }));
    return `scrypt$${N}$${r}$${p}$${salt}$${key.toString("hex")}`;
  }
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  try {
    if (stored.startsWith("argon2id$") || stored.startsWith("$argon2")) {
      const mod = await import("@node-rs/argon2");
      return await mod.verify(stored, password);
    }
    if (stored.startsWith("scrypt$")) {
      const [, N, r, p, salt, hex] = stored.split("$");
      const key = (await (scryptAsync as (p: string, s: string, k: number, o: object) => Promise<Buffer>)(password, salt, 64, { N: +N, r: +r, p: +p }));
      return timingSafeEqual(key, Buffer.from(hex, "hex"));
    }
    return false;
  } catch {
    return false;
  }
}

/** Cryptographically secure numeric OTP (default 6 digits). */
export function generateOtpCode(digits = 6): string {
  let code = "";
  for (let i = 0; i < digits; i++) code += String(randomInt(0, 10));
  return code;
}

export function generateToken(bytes = 32): string {
  return randomBytes(bytes).toString("base64url");
}

export function sha256(value: string): string {
  return createHash("sha256").update(value).digest("hex");
}

/** HMAC helper for signing provider callbacks / payloads. */
export function hmac(secret: string, value: string): string {
  return createHmac("sha256", secret || env.APP_SECRET).update(value).digest("hex");
}

export function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && timingSafeEqual(ba, bb);
}
