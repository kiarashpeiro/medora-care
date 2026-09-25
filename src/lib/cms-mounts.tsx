/**
 * Route mounts: CMS pages can overlay fixed storefront pages (shop, blog, …)
 * with page-builder blocks rendered above or below the page's own content.
 * The admin edits these overlays with the exact same builder/preview/publish
 * flow as standalone pages.
 */
import { prisma } from "@/lib/db";
import { safeJson } from "@/lib/shipping";
import type { Block } from "@/lib/blocks";

export const MOUNT_ROUTES = [
  { route: "shop", label: "فروشگاه (/shop)" },
  { route: "blog", label: "مجله (/blog)" },
  { route: "category", label: "صفحه دسته‌بندی (/category/[slug])" },
  { route: "product", label: "صفحه محصول (/product/[slug])" },
  { route: "cart", label: "سبد خرید (/cart)" },
  { route: "checkout", label: "تسویه حساب (/checkout)" },
  { route: "login", label: "ورود (/login)" },
  { route: "register", label: "ثبت‌نام (/register)" },
  { route: "account", label: "حساب کاربری (/account)" },
] as const;

export type MountRoute = (typeof MOUNT_ROUTES)[number]["route"];

export const MOUNT_POSITIONS = [
  { value: "standalone", label: "صفحه مستقل (/p/…)" },
  { value: "top", label: "بالای صفحه" },
  { value: "bottom", label: "پایین صفحه" },
] as const;

export function isValidMountRoute(route: string): boolean {
  return (MOUNT_ROUTES as readonly { route: string }[]).some((r) => r.route === route);
}

export function mountRouteLabel(route: string): string {
  return (MOUNT_ROUTES as readonly { route: string; label: string }[]).find((r) => r.route === route)?.label ?? route;
}

/** Published blocks of all pages mounted at (route, position), in page order. */
export async function getRouteBlocks(route: string, position: "top" | "bottom"): Promise<Block[]> {
  if (!isValidMountRoute(route)) return [];
  const pages = await prisma.cmsPage.findMany({
    where: { mountRoute: route, mountPosition: position, status: "PUBLISHED" },
    orderBy: { createdAt: "asc" },
  });
  return pages.flatMap((p) => safeJson<Block[]>(p.publishedBlocks ?? p.draftBlocks, []));
}

/** Server component that renders mounted blocks (nothing when empty). */
export async function MountedBlocks({ route, position }: { route: string; position: "top" | "bottom" }) {
  const { BlockRenderer } = await import("@/components/storefront/BlockRenderer");
  const blocks = await getRouteBlocks(route, position);
  if (blocks.length === 0) return null;
  return <div className="space-y-6"><BlockRenderer blocks={blocks} /></div>;
}
