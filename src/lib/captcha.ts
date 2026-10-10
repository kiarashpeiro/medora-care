/** Self-hosted CAPTCHA — zero external dependencies, works everywhere.
 *  Server-side store: challenges live ONLY in process memory keyed by an
 *  opaque sid — the answer never reaches the browser (fixes the
 *  base64-plaintext bypass). Challenges are single-use, expire in 10 min. */
import crypto from "crypto";
import { env } from "@/lib/env";

const TTL_MS = 10 * 60_000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789"; // no i/l/o/0/1

type Challenge = { answer: string; exp: number };
const g = globalThis as unknown as { __captchaStore?: Map<string, Challenge> };
const store = (g.__captchaStore ??= new Map<string, Challenge>());

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

function randomCode(len = 6): string {
  let out = "";
  for (let i = 0; i < len; i++) out += ALPHABET[crypto.randomInt(ALPHABET.length)];
  return out;
}

export type Captcha = { sid: string; ttlMinutes: number };

/** New challenge: the answer stays server-side; the client gets only the sid. */
export function issueCaptcha(): Captcha {
  const now = Date.now();
  for (const [k, v] of store) if (v.exp < now) store.delete(k);
  // Evict oldest first (Map keeps insertion order) — never wipe live challenges wholesale.
  while (store.size >= 20000) {
    const oldest = store.keys().next().value;
    if (oldest === undefined) break;
    store.delete(oldest);
  }
  const sid = crypto.randomBytes(12).toString("hex");
  store.set(sid, { answer: randomCode(6), exp: now + TTL_MS });
  return { sid, ttlMinutes: TTL_MS / 60_000 };
}

/** Verify user input (case/digit/Persian-normalized). Single-use. */
export function verifyCaptcha(sid: string, input: string): boolean {
  const rec = store.get(String(sid ?? ""));
  if (!rec) return false;
  store.delete(sid); // single-use
  if (Date.now() > rec.exp) return false;
  const norm = (s: string) =>
    s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
     .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
     .replace(/\s/g, "")
     .toLowerCase();
  return norm(input) === norm(rec.answer);
}

export type CaptchaGlyph = { ch: string; left: number; top: number; rotate: number; skew: number; size: number; color: string };
export type CaptchaLine = { x1: number; y1: number; x2: number; y2: number };

/** Random layout for the raster captcha image. The answer leaves the server
 *  only as pixels (never as text in SVG/HTML), and every render differs. */
export function captchaLayout(sid: string): { glyphs: CaptchaGlyph[]; lines: CaptchaLine[] } | null {
  const rec = store.get(String(sid ?? ""));
  if (!rec) return null;
  const W = 240, H = 68;
  const palette = ["#0c6c74", "#172a2e", "#8a4a4a", "#2a5a8a", "#4a6a3a", "#7a3a6a"];
  const rnd = (min: number, max: number) => min + Math.random() * (max - min);
  const glyphs = rec.answer.split("").map((ch, i) => ({
    ch,
    left: Math.round(14 + i * 36 + rnd(-4, 4)),
    top: Math.round(rnd(2, 14)),
    rotate: Math.round(rnd(-30, 30)),
    skew: Math.round(rnd(-10, 10)),
    size: Math.round(rnd(30, 40)),
    color: palette[crypto.randomInt(palette.length)],
  }));
  const lines = [...Array(7)].map(() => ({
    x1: Math.round(rnd(0, W)), y1: Math.round(rnd(0, H)), x2: Math.round(rnd(0, W)), y2: Math.round(rnd(0, H)),
  }));
  return { glyphs, lines };
}
