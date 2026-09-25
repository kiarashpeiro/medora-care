import { notFound, redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { BlockRenderer } from "@/components/storefront/BlockRenderer";
import { safeJson } from "@/lib/shipping";
import { getSettings } from "@/lib/settings";
import { pageThemeFor, pageThemeCss } from "@/lib/page-theme";
import type { Block } from "@/lib/blocks";

/**
 * Admin-only draft preview. Never exposed to customers; publishing is a
 * separate explicit action. Renders the page's color-theme overrides too,
 * so the builder's live preview matches production.
 */
export default async function PreviewPage({ params }: { params: Promise<{ slug: string }> }) {
  const admin = await getSessionUser("admin").catch(() => null);
  if (!admin || admin.role !== "ADMIN") redirect("/admin/login");
  const { slug } = await params;
  const page = await prisma.cmsPage.findUnique({ where: { slug } });
  if (!page) notFound();
  const blocks = safeJson<Block[]>(page.draftBlocks, []);
  const s = await getSettings();
  const theme = pageThemeFor(s, slug);
  return (
    <div className="min-h-screen bg-background">
      <p className="bg-warning/20 py-2 text-center text-xs">پیش‌نمایش پیش‌نویس — این نسخه منتشر نشده است</p>
      <style dangerouslySetInnerHTML={{ __html: pageThemeCss(theme, ".page-theme-scope") }} />
      <div className="page-theme-scope container-site space-y-6 py-6"><BlockRenderer blocks={blocks} preview /></div>
    </div>
  );
}
