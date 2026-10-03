import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { headers } from "next/headers";
import { getSettings } from "@/lib/settings";
import { availabilityFor, searchProducts } from "@/lib/catalog";
import { ProductCardAsync } from "@/components/storefront/ProductCard";
import { buildMetadata } from "@/lib/seo";
import { MountedBlocks } from "@/lib/cms-mounts";
import { decodedSlugParam } from "@/lib/slug";
import { breadcrumbStructuredData, siteUrl } from "@/lib/seo";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const cat = await prisma.category.findUnique({ where: { slug: await decodedSlugParam(params) } });
  if (!cat) return {};
  return buildMetadata({ title: cat.seoTitle ?? cat.name, description: cat.seoDescription ?? cat.description, path: `/category/${cat.slug}` });
}

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const cat = await prisma.category.findUnique({ where: { slug: await decodedSlugParam(params) } });
  if (!cat || !cat.isActive) notFound();

  const { products } = await searchProducts({ categoryId: cat.id, perPage: 24 });
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  const crumbs = breadcrumbStructuredData([
    { name: "خانه", url: siteUrl() },
    { name: cat.name, url: `${siteUrl()}/category/${cat.slug}` },
  ]);
  return (
    <div>
      <script type="application/ld+json" nonce={nonce} dangerouslySetInnerHTML={{ __html: JSON.stringify(crumbs) }} />
      <MountedBlocks route="category" position="top" />
      <nav aria-label="breadcrumb" className="mb-4 text-sm text-muted">
        <a href="/" className="hover:text-primary">خانه</a> / <span className="text-foreground">{cat.name}</span>
      </nav>
      <h1 className="mb-2 font-heading text-2xl font-bold">{cat.name}</h1>
      {cat.description && <p className="mb-6 max-w-3xl text-sm leading-7 text-muted">{cat.description}</p>}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
        {products.map((p) => {
          const base = p.stockMap.get(`${p.id}|`);
          const free = (base?.quantity ?? 0) - (base?.reserved ?? 0);
          return (
            <ProductCardAsync key={p.id} product={{
              id: p.id, slug: p.slug, name: p.name, price: p.price,
              salePrice: p.variants.length === 0 ? p.salePrice ?? null : null,
              image: p.images[0]?.url, quantityOnHand: free,
              allowBackorder: p.allowBackorder, variantCount: p.variants.length,
            }} />
          );
        })}
      </div>
      <MountedBlocks route="category" position="bottom" />
    </div>
  );
}
