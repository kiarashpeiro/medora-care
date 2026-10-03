import { prisma } from "@/lib/db";
import { headers } from "next/headers";
import { BlockRenderer } from "@/components/storefront/BlockRenderer";
import type { Block } from "@/lib/blocks";
import { safeJson } from "@/lib/shipping";
import { homeStructuredData, buildMetadata } from "@/lib/seo";

export async function generateMetadata() {
  return buildMetadata({ path: "/" });
}

export default async function HomePage() {
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const structured = await homeStructuredData();
  const page = await prisma.cmsPage.findUnique({ where: { slug: "home" } });
  const blocks: Block[] = safeJson<Block[]>(
    page?.publishedBlocks ?? page?.draftBlocks ?? "[]",
    []
  );
  return (
    <div className="space-y-6">
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(structured) }} />
      <BlockRenderer blocks={blocks} />
    </div>
  );
}
