import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { audit } from "@/lib/audit";
import { clientIpFromHeaders } from "@/lib/auth";
import { headers } from "next/headers";
import { saveImage } from "@/lib/storage";

const MAX_BYTES = 5 * 1024 * 1024;

/** Admin-only image upload. Type/size validated server-side from file bytes. */
export async function POST(request: Request) {
  const admin = await getSessionUser("admin");
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }
  let bytes: Uint8Array;
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return NextResponse.json({ ok: false, error: "NO_FILE" }, { status: 400 });
    if (file.size > MAX_BYTES) return NextResponse.json({ ok: false, error: "TOO_LARGE" }, { status: 413 });
    bytes = new Uint8Array(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ ok: false, error: "INVALID_FORM" }, { status: 400 });
  }
  try {
    const { url } = await saveImage(bytes);
    const h = await headers();
    await audit({ actorId: admin.id, actorLabel: admin.email ?? "admin", action: "media.uploaded", entity: "media", entityId: url, ip: clientIpFromHeaders(h) });
    return NextResponse.json({ ok: true, url });
  } catch (e) {
    const code = e instanceof Error ? e.message : "UNKNOWN";
    const status = code === "TOO_LARGE" ? 413 : code === "UNSUPPORTED_TYPE" ? 415 : 500;
    return NextResponse.json({ ok: false, error: code }, { status });
  }
}
