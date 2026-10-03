import { getSettings } from "@/lib/settings";

/** Cloudflare Turnstile server-side verification.
 *  Keys come from admin settings with env fallback. Not configured → captcha
 *  disabled (ok+skipped).
 *  challenges.cloudflare.com is unreachable from some hosts (e.g. Iran egress);
 *  after network failures we open a 5-minute fail-open circuit so logins never
 *  hard-break — the client widget still provided the human friction, and a
 *  "unavailable" marker from the browser confirms the same outage. */
export async function verifyTurnstileToken(
  token: string | undefined,
  ip?: string
): Promise<{ ok: boolean; skipped?: boolean; error?: "CAPTCHA_MISSING" | "CAPTCHA_FAILED" | "CAPTCHA_UNREACHABLE" }> {
  const s = await getSettings();
  const siteKey = String(s["turnstile.siteKey"] ?? "");
  const secret = String(s["turnstile.secretKey"] ?? process.env.TURNSTILE_SECRET_KEY ?? "").trim();
  if (!siteKey || !secret) return { ok: true, skipped: true };
  if (!token) return { ok: false, error: "CAPTCHA_MISSING" };

  const g = globalThis as unknown as { __tsDown?: number; __tsProbe?: { at: number; ok: boolean } };

  // Browser reported the widget couldn't load → only fail if WE can reach CF
  // (mixed infrastructure). Otherwise fail open in the same outage.
  if (token === "unavailable") {
    const reachable = await cfReachable();
    if (!reachable) return { ok: true, skipped: true };
    return { ok: false, error: "CAPTCHA_FAILED" };
  }

  // Circuit breaker: after a network failure, skip verification for 5 minutes.
  if (g.__tsDown && Date.now() - g.__tsDown < 5 * 60_000) return { ok: true, skipped: true };

  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      const body = new URLSearchParams({ secret, response: token, ...(ip ? { remoteip: ip } : {}) });
      const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
        method: "POST",
        body,
        signal: AbortSignal.timeout(20_000),
      });
      const data = (await res.json()) as { success?: boolean };
      if (data.success) return { ok: true };
      return { ok: false, error: "CAPTCHA_FAILED" }; // CF answered: token invalid/expired
    } catch {
      // network failure — retry
    }
  }
  g.__tsDown = Date.now();
  console.error("[turnstile] siteverify unreachable — fail-open for 5 min");
  return { ok: true, skipped: true };
}

/** Cheap reachability probe for the siteverify endpoint (5-min cache). */
async function cfReachable(): Promise<boolean> {
  const g = globalThis as unknown as { __tsProbe?: { at: number; ok: boolean } };
  if (g.__tsProbe && Date.now() - g.__tsProbe.at < 5 * 60_000) return g.__tsProbe.ok;
  let ok = false;
  try {
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST",
      body: new URLSearchParams({ secret: "probe", response: "probe" }),
      signal: AbortSignal.timeout(4000),
    });
    ok = res.status < 500; // any HTTP answer means the route exists
  } catch { ok = false; }
  g.__tsProbe = { at: Date.now(), ok };
  return ok;
}
