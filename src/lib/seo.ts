/**
 * SEO helpers: metadata generation, sitemap, robots, structured data.
 * Admin-configurable per entity (title/description/slug/canonical/OG).
 */
import type { Metadata } from "next";
import { getSettings, storeName } from "@/lib/settings";

/** Canonical site base URL from the server environment. */
export function siteUrl(): string {
  return (process.env.APP_URL || "http://localhost:3000").replace(/\/+$/, "");
}

function absoluteUrl(u?: string | null): string | undefined {
  if (!u) return undefined;
  return u.startsWith("http") ? u : `${siteUrl()}${u}`;
}

export type SeoInput = {
  title?: string | null;
  description?: string | null;
  canonical?: string | null;
  ogImage?: string | null;
  noindex?: boolean;
  /** Absolute path of the page (e.g. "/shop") — builds canonical + og:url. */
  path?: string;
};

export async function buildMetadata(input: SeoInput): Promise<Metadata> {
  const s = await getSettings();
  const store = await storeName();
  const template = s["seo.titleTemplate"] as string;
  const title = input.title
    ? template.replace("%s", input.title).replace("%s", store)
    : (s["seo.defaultTitle"] as string);
  const description = input.description || (s["seo.defaultDescription"] as string);
  const images = absoluteUrl(input.ogImage || (s["seo.ogImage"] as string));
  const url = input.path ? `${siteUrl()}${input.path}` : undefined;
  return {
    // absolute: the root layout's title.template must not append the store name again
    title: { absolute: title },
    description,
    alternates: { canonical: input.canonical ?? url },
    robots: input.noindex ? { index: false, follow: false } : undefined,
    openGraph: {
      title,
      description,
      url,
      siteName: store,
      locale: "fa_IR",
      type: "website",
      images: images ? [{ url: images }] : undefined,
    },
    twitter: {
      card: images ? "summary_large_image" : "summary",
      title,
      description,
      images: images ? [images] : undefined,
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
      url: `${siteUrl()}/product/${p.slug}`,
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


/** WebSite + OnlineStore rich results for the home page (sitelinks searchbox etc.). */
export async function homeStructuredData(): Promise<unknown[]> {
  const s = await getSettings();
  const store = await storeName();
  const base = siteUrl();
  const logo = (s["theme.logo"] as string) || undefined;
  return [
    {
      "@context": "https://schema.org",
      "@type": "WebSite",
      name: store,
      alternateName: (s["general.storeNameEn"] as string) || undefined,
      url: base,
      inLanguage: "fa-IR",
      potentialAction: {
        "@type": "SearchAction",
        target: { "@type": "EntryPoint", urlTemplate: `${base}/shop?q={search_term_string}` },
        "query-input": "required name=search_term_string",
      },
    },
    {
      "@context": "https://schema.org",
      "@type": "OnlineStore",
      name: store,
      url: base,
      ...(logo ? { image: absoluteUrl(logo) } : {}),
      ...(s["general.contactPhone"] ? { telephone: s["general.contactPhone"] } : {}),
      ...(s["general.contactEmail"] ? { email: s["general.contactEmail"] } : {}),
      address: { "@type": "PostalAddress", addressCountry: "IR", ...(s["general.contactAddress"] ? { streetAddress: s["general.contactAddress"] } : {}) },
    },
  ];
}
