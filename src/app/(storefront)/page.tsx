import { prisma } from "@/lib/db";
import { BlockRenderer } from "@/components/storefront/BlockRenderer";
import type { Block } from "@/lib/blocks";
import { safeJson } from "@/lib/shipping";

export default async function HomePage() {
  const page = await prisma.cmsPage.findUnique({ where: { slug: "home" } });
  const blocks: Block[] = safeJson<Block[]>(
    page?.publishedBlocks ?? page?.draftBlocks ?? "[]",
    []
  );
  return <div className="space-y-6"><BlockRenderer blocks={blocks} /></div>;
}
