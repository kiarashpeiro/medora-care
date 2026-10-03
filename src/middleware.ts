/**
 * Nonce-based Content-Security-Policy (Next.js official pattern).
 * Generates a per-request nonce, feeds it to Next's script bootstrap via the
 * `x-nonce` request header, and delivers a strict CSP (no unsafe-inline/eval)
 * on every response. layout.tsx reads the nonce from headers() and stamps the
 * one allowed inline script (theme pre-paint) + JSON-LD blocks.
 */
import { NextRequest, NextResponse } from "next/server";

export async function middleware(request: NextRequest) {
  const nonce = Buffer.from(crypto.randomUUID()).toString("base64");
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic' https: 'unsafe-inline'`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob: https:",
    "font-src 'self' data:",
    "frame-src https://challenges.cloudflare.com",
    "connect-src 'self' https://challenges.cloudflare.com",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self' https:",
    "frame-ancestors 'self'",
    "upgrade-insecure-requests",
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("content-security-policy", csp);

  const response = NextResponse.next({ request: { headers: requestHeaders } });
  response.headers.set("content-security-policy", csp);
  return response;
}

export const config = {
  // Static assets, uploaded media and metadata endpoints skip the middleware.
  matcher: [
    {
      source: "/((?!_next/static|_next/image|media/|manifest.webmanifest|robots.txt|sitemap.xml|security.txt|favicon.ico).*)",
      missing: [
        { type: "header", key: "next-router-prefetch" },
        { type: "header", key: "purpose", value: "prefetch" },
      ],
    },
  ],
};
