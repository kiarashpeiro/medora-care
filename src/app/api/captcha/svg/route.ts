import { captchaSvg } from "@/lib/captcha";

/** Self-hosted captcha image: /api/captcha/svg?ct=<signed challenge> */
export async function GET(request: Request) {
  const ct = new URL(request.url).searchParams.get("ct") ?? "";
  const svg = captchaSvg(ct);
  if (!svg) return new Response("Not Found", { status: 404 });
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "no-store" },
  });
}
