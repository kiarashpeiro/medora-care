import { getSettings } from "@/lib/settings";

/** Cloudflare Turnstile server-side verification.
 *  Keys come from admin settings (email/notifications panel) with env fallback.
 *  Not configured → captcha disabled (ok+skipped).
 *  challenges.cloudflare.com is unreachable from some hosts (e.g. Iran egress);
 *  after repeated network failures we open a 5-minute fail-open circuit so
 *  logins never hard-break, while the client widget still provided friction. */
export async function verifyTurnstileToken(
  token: string | undefined,
  ip?: string
): Promise<{ ok: boolean; skipped?: boolean; error?: "CAPTCHA_MISSING" | "CAPTCHA_FAILED" | "CAPTCHA_UNREACHABLE" }> {
  const s = await getSettings();
  const siteKey = String(s["turnstile.siteKey"] ?? "");
  const secret = String(s["turnstile.secretKey"] ?? process.env.TURNSTILE_SECRET_KEY ?? "").trim();
  if (!siteKey || !secret) return { ok: true, skipped: true };
  if (!token) return { ok: false, error: "CAPTCHA_MISSING" };

  // Circuit breaker: after a network failure, skip verification for 5 minutes.
  const g = globalThis as unknown as { __tsDown?: number };
  if (g.__tsDown && Date.now() - g.__tsDown < 5 * 60_000) return { ok: true, skipped: true };

  let reached = false;
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const body = new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) });
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(20_000),
      });
      reached = true;
      const data = (await res.json()) as { success?: boolean };
      if (data.success) return { ok: true };
      return { ok: false, error: "CAPTCHA_FAILED" }; // CF answered: token invalid/expired
    } catch {
      // network failure — retry
    }
  }
  if (!reached) {
    g.__tsDown = Date.now();
    console.error("[turnstile] siteverify unreachable — fail-open for 5 min");
  }
  return { ok: true, skipped: true };
}
