/**
 * SEO helpers: metadata generation, sitemap, robots, structured data.
 * Admin-configurable per entity (title/description/slug/canonical/OG).
 */
import type { Metadata } from "next";
import { getSettings, storeName } from "@/lib/settings";

export type SeoInput = {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  ogImage?: string | null;
  noindex?: boolean;
};

export async function buildMetadata(input: SeoInput): Promise<Metadata> {
  const s = await getSettings();
  const store = await storeName();
  const template = s["seo.titleTemplate"] as string;
  const title = input.title
    ? template.replace("%s", input.title).replace("%s", store)
    : (s["seo.defaultTitle"] as string);
  const description = input.description || (s["seo.defaultDescription"] as string);
  return {
    title,
    description,
    alternates: input.canonical ? { canonical: input.canonical } : undefined,
    robots: input.noindex ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      images: input.ogImage || (s["seo.ogImage"] as string) || undefined,
      type: "website",
    },
  };
}

export function productStructuredData(p: {
  name: string; description?: string | null; slug: string; images: string[]; price: number; currency: string; availability: "InStock" | "OutOfStock"; brand?: string | null; sku?: string | null;
}) {
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    name: p.name,
    description: p.description ?? undefined,
    image: p.images,
    sku: p.sku ?? undefined,
    brand: p.brand ? { "@type": "Brand", name: p.brand } : undefined,
    offers: {
      "@type": "Offer",
      price: p.price,
      priceCurrency: p.currency,
      availability: `https://schema.org/${p.availability}`,
    },
  };
}

export function breadcrumbStructuredData(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: it.name,
      item: it.url,
    })),
  };
}
