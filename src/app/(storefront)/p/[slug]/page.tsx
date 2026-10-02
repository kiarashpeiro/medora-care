import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { BlockRenderer } from "@/components/storefront/BlockRenderer";
import { buildMetadata } from "@/lib/seo";
import { safeJson } from "@/lib/shipping";
import { getSettings } from "@/lib/settings";
import { pageThemeFor, pageThemeCss } from "@/lib/page-theme";
import { decodedSlugParam } from "@/lib/slug";
import type { Block } from "@/lib/blocks";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const page = await prisma.cmsPage.findUnique({ where: { slug: await decodedSlugParam(params) } });
  if (!page) return {};
  return buildMetadata({ title: page.seoTitle ?? page.title, description: page.seoDescription, path: `/p/${page.slug}` });
}

export default async function CmsPageView({ params }: { params: Promise<{ slug: string }> }) {
  const slug = await decodedSlugParam(params);
  const page = await prisma.cmsPage.findUnique({ where: { slug } });
  if (!page || page.status !== "PUBLISHED") notFound();
  const blocks = safeJson<Block[]>(page.publishedBlocks ?? page.draftBlocks, []);
  const s = await getSettings();
  const theme = pageThemeFor(s, slug);
  return (
    <article className="mx-auto max-w-4xl">
      <style dangerouslySetInnerHTML={{ __html: pageThemeCss(theme, ".page-theme-scope") }} />
      <div className="page-theme-scope">
        <h1 className="mb-6 font-heading text-2xl font-bold">{page.title}</h1>
        <BlockRenderer blocks={blocks} />
      </div>
    </article>
  );
}
