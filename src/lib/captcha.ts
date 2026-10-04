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
  if (store.size > 5000) store.clear();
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

/** Distorted SVG rendering — draws the stored answer glyph-by-glyph from the
 *  server-side store. Every render is visually unique. */
export function captchaSvg(sid: string): string | null {
  const rec = store.get(String(sid ?? ""));
  if (!rec) return null;
  const W = 240, H = 68;
  const palette = ["#0c6c74", "#172a2e", "#8a4a4a", "#2a5a8a", "#4a6a3a", "#7a3a6a"];
  const rnd = (min: number, max: number) => min + Math.random() * (max - min);
  const glyphs = rec.answer.split("").map((ch, i) => {
    const x = 24 + i * 30 + rnd(-5, 5);
    const y = 46 + rnd(-8, 8);
    const rot = rnd(-32, 32).toFixed(1);
    const size = (28 + rnd(0, 14)).toFixed(0);
    const fill = palette[i % palette.length];
    const skew = rnd(-8, 8).toFixed(1);
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)}) skewX(${skew})" font-family="Georgia,serif" font-size="${size}" font-style="${Math.random() > 0.5 ? "italic" : "normal"}" fill="${fill}">${ch}</text>`;
  }).join("");
  const noise =
    [...Array(6)].map(() => {
      const x1 = rnd(0, W), y1 = rnd(0, H), x2 = rnd(0, W), y2 = rnd(0, H);
      return `<line x1="${x1.toFixed(0)}" y1="${y1.toFixed(0)}" x2="${x2.toFixed(0)}" y2="${y2.toFixed(0)}" stroke="#94a1a5" stroke-width="1" opacity=".7"/>`;
    }).join("") +
    [...Array(3)].map(() => {
      const cx = rnd(0, W).toFixed(0), cy = rnd(0, H).toFixed(0), r = rnd(10, 30).toFixed(0);
      return `<circle cx="${cx}" cy="${cy}" r="${r}" fill="none" stroke="#94a1a5" stroke-width="1" opacity=".5"/>`;
    }).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="کد امنیتی">` +
    `<rect width="${W}" height="${H}" fill="#eef2f1"/>` +
    `<g opacity=".25">${noise}</g>${glyphs}` +
    `</svg>`
  );
}
