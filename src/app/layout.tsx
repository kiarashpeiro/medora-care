import type { Metadata } from "next";
import { headers } from "next/headers";
import "@fontsource/vazirmatn/400.css";
import "@fontsource/vazirmatn/500.css";
import "@fontsource/vazirmatn/600.css";
import "@fontsource/vazirmatn/700.css";
import "./globals.css";
import { getSettings, storeName } from "@/lib/settings";
import { themeCss } from "@/lib/theme";
import { siteUrl } from "@/lib/seo";

export async function generateMetadata(): Promise<Metadata> {
  const name = await storeName();
  const s = await getSettings();
  const ogImage = (s["seo.ogImage"] as string) || (s["theme.logo"] as string) || undefined;
  return {
    metadataBase: new URL(siteUrl()),
    title: { default: (s["seo.defaultTitle"] as string) || name, template: `%s | ${name}` },
    description: s["seo.defaultDescription"] as string,
    icons: (s["theme.favicon"] as string) || undefined,
    openGraph: {
      siteName: name,
      locale: "fa_IR",
      type: "website",
      images: ogImage ? [{ url: ogImage }] : undefined,
    },
    twitter: { card: ogImage ? "summary_large_image" : "summary" },
  };
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const s = await getSettings();
  const locale = (s["general.defaultLanguage"] as string) || "fa";
  const dir = locale === "fa" ? "rtl" : "ltr";
  const css = await themeCss();
  // Per-request nonce stamped by src/middleware.ts (nonce-based CSP).
  const nonce = (await headers()).get("x-nonce") ?? undefined;
  return (
    <html lang={locale} dir={dir} suppressHydrationWarning>
      <head>
        <style dangerouslySetInnerHTML={{ __html: css }} />
        {/* Warm up Turnstile (login captcha) — script served same-origin, iframe via CF */}
        <link rel="preload" as="script" href="/turnstile/v0/api.js" />
        <link rel="preconnect" href="https://challenges.cloudflare.com" crossOrigin="anonymous" />
        {/* Apply saved theme, or follow the visitor's device automatically — before first paint.
            While following the device (auto), a live listener switches the site when the device theme changes. */}
        <script nonce={nonce} dangerouslySetInnerHTML={{ __html: `(function(){try{var mq=window.matchMedia("(prefers-color-scheme: dark)");function apply(){var s=localStorage.getItem("mc-theme");var t=(s==="dark"||s==="light")?s:(mq.matches?"dark":"light");document.documentElement.dataset.theme=t;}apply();mq.addEventListener("change",apply);}catch(e){}})();` }} />
      </head>
      <body className="bg-background text-foreground font-sans min-h-screen flex flex-col">
        {children}
      </body>
    </html>
  );
}
