import { NextResponse } from "next/server";
import { headers } from "next/headers";
import { issueCaptcha } from "@/lib/captcha";
import { clientIpFromHeaders } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";

/** Issues a fresh challenge (opaque sid only — the answer stays server-side). */
export async function GET() {
  const ip = clientIpFromHeaders(await headers());
  const limited = await rateLimit(`captcha:ip:${ip}`, 60, 600);
  if (!limited.allowed) {
    return NextResponse.json({ error: "RATE_LIMITED" }, { status: 429, headers: { "retry-after": String(limited.retryAfterSec ?? 60) } });
  }
  return NextResponse.json(issueCaptcha(), { headers: { "cache-control": "no-store" } });
}
