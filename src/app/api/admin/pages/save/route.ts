import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { saveDraftAction, publishPageAction } from "@/app/actions/admin-cms";
import { audit } from "@/lib/audit";
import { clientIpFromHeaders } from "@/lib/auth";
import { headers } from "next/headers";
import { prisma } from "@/lib/db";
import { getSettings, setSetting } from "@/lib/settings";
import { sanitizePageTheme, pageOverridesMap } from "@/lib/page-theme";

const blockSchema = z.object({ id: z.string(), type: z.string() }).passthrough();
const bodySchema = z.object({
  pageId: z.string().min(1),
  blocks: z.array(blockSchema).optional(),
  note: z.string().max(200).optional(),
  publish: z.boolean().optional(),
  snapshot: z.boolean().optional(),
  theme: z.record(z.string()).optional(),
});

/** Save/publish/autosave/theme endpoint for the visual page builder (admin session required). */
export async function POST(request: Request) {
  const admin = await getSessionUser("admin");
  if (!admin || admin.role !== "ADMIN") {
    return NextResponse.json({ ok: false, error: "FORBIDDEN" }, { status: 403 });
  }
  const parsed = bodySchema.safeParse(await request.json());
  if (!parsed.success) return NextResponse.json({ ok: false, error: "INVALID" }, { status: 400 });
  const { pageId, blocks, note, publish, snapshot, theme } = parsed.data;
  const h = await headers();
  const auditProps = { actorId: admin.id, actorLabel: admin.email ?? "admin", entity: "page" as const, entityId: pageId, ip: clientIpFromHeaders(h) };

  const page = await prisma.cmsPage.findUnique({ where: { id: pageId }, select: { slug: true } });
  if (!page) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });

  if (blocks) {
    const saved = await saveDraftAction(JSON.stringify(blocks), pageId, note, snapshot ?? true);
    if (!saved.ok) return NextResponse.json({ ok: false, error: "NOT_FOUND" }, { status: 404 });
    if (publish) {
      await publishPageAction(pageId);
      await audit({ ...auditProps, action: "site.published" });
    }
  }

  if (theme) {
    // Per-page color theme lives in the "theme.pageOverrides" settings map keyed by slug.
    const s = await getSettings();
    const map = pageOverridesMap(s);
    const clean = sanitizePageTheme(theme);
    if (Object.keys(clean).length === 0) delete map[page.slug];
    else map[page.slug] = clean;
    await setSetting("theme.pageOverrides", map);
    await audit({ ...auditProps, action: "page.theme_updated", after: { slug: page.slug, theme: clean } });
  }

  if (!blocks && !theme) return NextResponse.json({ ok: false, error: "NOTHING_TO_SAVE" }, { status: 400 });
  return NextResponse.json({ ok: true });
}
