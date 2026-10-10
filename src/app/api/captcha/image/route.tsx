import { ImageResponse } from "next/og";
import { captchaLayout } from "@/lib/captcha";

/** Raster captcha image: /api/captcha/image?sid=<opaque challenge id>.
 *  PNG only — the answer never appears as text in the response. */
export async function GET(request: Request) {
  const sid = new URL(request.url).searchParams.get("sid") ?? "";
  const layout = captchaLayout(sid);
  if (!layout) return new Response("Not Found", { status: 404 });

  return new ImageResponse(
    (
      <div style={{ width: 240, height: 68, display: "flex", position: "relative", background: "#eef2f1", overflow: "hidden" }}>
        <svg width="240" height="68" viewBox="0 0 240 68" style={{ position: "absolute", left: 0, top: 0 }}>
          {layout.lines.map((l, i) => (
            <line key={i} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} stroke="#8b9a9e" strokeWidth={1.4} opacity={0.75} />
          ))}
        </svg>
        {layout.glyphs.map((g, i) => (
          <div
            key={i}
            style={{
              position: "absolute",
              left: g.left,
              top: g.top,
              fontSize: g.size,
              color: g.color,
              transform: `rotate(${g.rotate}deg) skewX(${g.skew}deg)`,
              display: "flex",
            }}
          >
            {g.ch}
          </div>
        ))}
      </div>
    ),
    { width: 240, height: 68, headers: { "cache-control": "no-store" } }
  );
}
