import type { MetadataRoute } from "next";
import { getSettings } from "@/lib/settings";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const s = await getSettings();
  const base = process.env.APP_URL || "http://localhost:3000";
  const rules = s["seo.robots"] === "noindex,nofollow"
    ? [{ userAgent: "*", disallow: "/" }]
    : [
        { userAgent: "*", allow: "/", disallow: ["/admin", "/account", "/api", "/checkout", "/cart"] },
      ];
  return { rules, sitemap: `${base}/sitemap.xml` };
}
