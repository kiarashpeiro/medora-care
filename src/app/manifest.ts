import type { MetadataRoute } from "next";
import { getSettings, storeName } from "@/lib/settings";

export const dynamic = "force-dynamic";

/** PWA web app manifest — installable on phones, theme follows the brand. */
export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const s = await getSettings();
  const name = await storeName();
  return {
    name,
    short_name: (s["general.storeNameEn"] as string) || name,
    description: (s["seo.defaultDescription"] as string) || undefined,
    start_url: "/",
    display: "standalone",
    dir: "rtl",
    lang: "fa-IR",
    background_color: "#F9FAF6",
    theme_color: "#0C6C74",
    icons: [
      { src: (s["theme.favicon"] as string) || "/placeholder.svg", sizes: "any", type: "image/svg+xml" },
    ],
  };
}
