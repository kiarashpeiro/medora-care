import type { MetadataRoute } from "next";
import { prisma } from "@/lib/db";

// Hourly ISR: URLs reflect the server's APP_URL without a rebuild.
export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = process.env.APP_URL || "http://localhost:3000";
  try {
    const [products, categories, pages, posts] = await Promise.all([
      prisma.product.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
      prisma.category.findMany({ where: { isActive: true }, select: { slug: true } }),
      prisma.cmsPage.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
      prisma.blogPost.findMany({ where: { status: "PUBLISHED" }, select: { slug: true, updatedAt: true } }),
    ]);
    const staticPages = ["", "/shop", "/cart", "/login", "/register", "/blog", "/p/about", "/p/contact", "/p/terms", "/p/privacy-policy"];
    return [
      ...staticPages.map((p) => ({ url: `${base}${p}`, changeFrequency: "weekly" as const, priority: p === "" ? 1 : 0.6 })),
      ...products.map((p) => ({ url: `${base}/product/${p.slug}`, lastModified: p.updatedAt, priority: 0.8 })),
      ...categories.map((c) => ({ url: `${base}/category/${c.slug}`, priority: 0.7 })),
      ...pages.filter((pg) => pg.slug !== "home").map((pg) => ({ url: `${base}/p/${pg.slug}`, lastModified: pg.updatedAt, priority: 0.5 })),
      ...posts.map((b) => ({ url: `${base}/blog/${b.slug}`, lastModified: b.updatedAt, priority: 0.6 })),
    ];
  } catch {
    return [{ url: base }];
  }
}
