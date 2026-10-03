/** Self-hosted CAPTCHA — zero external dependencies, works everywhere.
 *  Stateless: the challenge is a signed (HMAC-SHA256, APP_SECRET) base64 token
 *  carrying the answer + expiry. The SVG endpoint draws the answer as
 *  individually transformed glyphs (no plain-text string to OCR trivially).
 *  Verification is digit-normalized (Persian/Arabic/Latin all accepted). */
import crypto from "crypto";

const secret = () => process.env.APP_SECRET || "medora-dev-secret";
const TTL_MS = 10 * 60_000;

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
  const answer = String(Math.floor(1000 + Math.random() * 9000));
  const payload = JSON.stringify({ a: answer, e: Date.now() + TTL_MS });
  const data = Buffer.from(payload).toString("base64url");
  return { ct: `${data}.${hmac(data)}`, ttlMinutes: TTL_MS / 60_000 };
}

/** Verify user input against the signed challenge. */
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
     .replace(/\s/g, "");
  return norm(input) === norm(payload.a);
}

/** Distorted SVG rendering of the answer (glyph-by-glyph, hard to OCR). */
export function captchaSvg(ct: string): string | null {
  const [data, sig] = String(ct ?? "").split(".");
  if (!data || !sig || !safeEqual(hmac(data), sig)) return null;
  let answer = "0000";
  try {
    answer = JSON.parse(Buffer.from(data, "base64url").toString("utf8")).a ?? "0000";
  } catch {
    return null;
  }
  const W = 180, H = 64;
  const palette = ["#0c6c74", "#172a2e", "#8a4a4a", "#2a5a8a", "#4a6a3a"];
  const glyphs = answer.split("").map((ch, i) => {
    const x = 26 + i * 36 + (Math.random() * 8 - 4);
    const y = 42 + (Math.random() * 10 - 5);
    const rot = (Math.random() * 36 - 18).toFixed(1);
    const size = 30 + Math.floor(Math.random() * 10);
    const fill = palette[i % palette.length];
    return `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}" transform="rotate(${rot} ${x.toFixed(1)} ${y.toFixed(1)})" font-family="Georgia,serif" font-size="${size}" font-weight="bold" fill="${fill}">${ch}</text>`;
  }).join("");
  const noise = [...Array(4)].map(() => {
    const x1 = Math.random() * W, y1 = Math.random() * H, x2 = Math.random() * W, y2 = Math.random() * H;
    return `<line x1="${x1.toFixed(0)}" y1="${y1.toFixed(0)}" x2="${x2.toFixed(0)}" y2="${y2.toFixed(0)}" stroke="#94a1a5" stroke-width="1" opacity=".7"/>`;
  }).join("");
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="کد امنیتی">` +
    `<rect width="${W}" height="${H}" fill="#eef2f1"/>` +
    `<g opacity=".25">${noise}</g>${glyphs}` +
    `</svg>`
  );
}
