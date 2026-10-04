import { captchaSvg } from "@/lib/captcha";

/** Self-hosted captcha image: /api/captcha/svg?ct=<signed challenge> */
export async function GET(request: Request) {
  const sid = new URL(request.url).searchParams.get("sid") ?? "";
  const svg = captchaSvg(sid);
  if (!svg) return new Response("Not Found", { status: 404 });
  return new Response(svg, {
    headers: { "content-type": "image/svg+xml; charset=utf-8", "cache-control": "no-store" },
  });
}
