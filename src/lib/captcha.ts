/** Self-hosted CAPTCHA — zero external dependencies, works everywhere.
 *  Stateless: the challenge is a signed (HMAC-SHA256, APP_SECRET) base64 token
 *  carrying the answer + expiry. The SVG endpoint draws the answer as
 *  individually transformed glyphs (no plain-text string to OCR trivially).
 *  The answer is a RANDOM 6-char alphanumeric code — different every single
 *  time (alphabet excludes look-alikes: i, l, o, 0, 1).
 *  Verification is case/digit-normalized (Persian/Arabic/Latin all accepted). */
import crypto from "crypto";

const secret = () => process.env.APP_SECRET || "medora-dev-secret";
const TTL_MS = 10 * 60_000;
const ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";

export type Captcha = { ct: string; ttlMinutes: number };

function hmac(data: string): string {
  return crypto.createHmac("sha256", secret()).update(data).digest("base64url");
}

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a), bb = Buffer.from(b);
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

/** New challenge: ct = "<data>.<sig>" (data = base64url JSON {a, e}). */
export function issueCaptcha(): Captcha {
  let answer = "";
  for (let i = 0; i < 6; i++) answer += ALPHABET[crypto.randomInt(ALPHABET.length)];
  const payload = JSON.stringify({ a: answer, e: Date.now() + TTL_MS });
  const data = Buffer.from(payload).toString("base64url");
  return { ct: `${data}.${hmac(data)}`, ttlMinutes: TTL_MS / 60_000 };
}

/** Verify user input against the signed challenge (case/digit-insensitive). */
export function verifyCaptcha(ct: string, input: string): boolean {
  const [data, sig] = String(ct ?? "").split(".");
  if (!data || !sig || !safeEqual(hmac(data), sig)) return false;
  let payload: { a?: string; e?: number };
  try {
    payload = JSON.parse(Buffer.from(data, "base64url").toString("utf8"));
  } catch {
    return false;
  }
  if (!payload.a || !payload.e || Date.now() > payload.e) return false;
  const norm = (s: string) =>
    s.replace(/[۰-۹]/g, (d) => String("۰۱۲۳۴۵۶۷۸۹".indexOf(d)))
     .replace(/[٠-٩]/g, (d) => String("٠١٢٣٤٥٦٧٨٩".indexOf(d)))
     .replace(/\s/g, "")
     .toLowerCase();
  return norm(input) === norm(payload.a).toLowerCase();
}

/** Distorted SVG rendering of the answer (glyph-by-glyph, hard to OCR).
 *  Every render is visually unique: random glyph transforms, colors, arcs, noise. */
export function captchaSvg(ct: string): string | null {
  const [data, sig] = String(ct ?? "").split(".");
  if (!data || !sig || !safeEqual(hmac(data), sig)) return null;
  let answer = "0000";
  try {
    answer = JSON.parse(Buffer.from(data, "base64url").toString("utf8")).a ?? "0000";
  } catch {
    return null;
  }
  const W = 240, H = 68;
  const palette = ["#0c6c74", "#172a2e", "#8a4a4a", "#2a5a8a", "#4a6a3a", "#7a3a6a"];
  const rnd = (min: number, max: number) => (min + Math.random() * (max - min));
  const glyphs = answer.split("").map((ch, i) => {
    const x = 24 + i * 30 + rnd(-5, 5);
    const y = 46 + rnd(-8, 8);
    const rot = rnd(-32, 32).toFixed(1);
    const size = (28 + rnd(0, 14)).toFixed(0);
    const fill = palette[Math.floor(Math.random() * palette.length)];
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
