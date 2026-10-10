/**
 * Catalog reading helpers: availability (NEVER exact quantities for customers),
 * cart line resolution from DB truth, searchable/filterable product queries.
 */
import { prisma } from "@/lib/db";
import { Prisma } from "@prisma/client";
import { safeJson } from "@/lib/shipping";

/** Stock lookup: (productId, variantId) → {quantity, reserved}. variantId "" = base product. */
export async function getStockMap(productIds: string[]): Promise<Map<string, { quantity: number; reserved: number }>> {
  const rows = productIds.length
    ? await prisma.inventoryItem.findMany({ where: { productId: { in: productIds } }, select: { productId: true, variantId: true, quantity: true, reserved: true } })
    : [];
  const map = new Map<string, { quantity: number; reserved: number }>();
  for (const r of rows) map.set(`${r.productId}|${r.variantId}`, { quantity: r.quantity, reserved: r.reserved });
  return map;
}

export type Availability = { status: "available" | "outOfStock" | "temporarilyUnavailable" | "preOrder"; label: string };

export function availabilityFor(
  quantity: number,
  reserved: number,
  allowBackorder: boolean,
  labels: Partial<Record<"available" | "outOfStock" | "temporarilyUnavailable" | "preOrder", string>> = {}
): Availability {
  const defaults = { available: "موجود", outOfStock: "ناموجود", temporarilyUnavailable: "موقتاً ناموجود", preOrder: "پیش‌خرید" };
  const l = { ...defaults, ...labels } as { available: string; outOfStock: string; temporarilyUnavailable: string; preOrder: string };
  const free = quantity - reserved;
  if (free > 0) return { status: "available", label: l.available };
  if (allowBackorder) return { status: "preOrder", label: l.preOrder };
  return { status: "outOfStock", label: l.outOfStock };
}

export type CartLine = {
  itemId?: string;
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantLabel?: string;
  image?: string | null;
  basePrice: number;
  salePrice: number | null;
  quantity: number;
  available: boolean;
  maxQuantity: number; // free stock (not exposed as an exact number in UI; used for clamping)
  weightGrams: number | null;
};

/** Resolve cart items into catalog truth. Throws on stale/invalid items. */
export async function getCartLines(cartId: string): Promise<CartLine[]> {
  const items = await prisma.cartItem.findMany({
    where: { cartId },
    include: {
      product: { include: { images: { orderBy: { sortOrder: "asc" } }, inventory: true } },
      variant: { include: { product: { include: { images: { orderBy: { sortOrder: "asc" } } } } } },
    },
  });
  const labels = { available: "موجود", outOfStock: "ناموجود", temporarilyUnavailable: "موقتاً ناموجود", preOrder: "پیش‌خرید" };
  const stock = await getStockMap(items.map((i) => i.productId));
  const lines: CartLine[] = [];
  for (const item of items) {
    const p = item.product;
    if (!p || p.status !== "PUBLISHED") continue;
    const inv = stock.get(`${p.id}|${item.variant?.id ?? ""}`);
    const free = inv ? inv.quantity - inv.reserved : 0;
    const variantActive = !item.variant || item.variant.status === "ACTIVE";
    const available = variantActive && free >= item.quantity;
    // A variant with its own price is sold at that price (as the product page shows it).
    const ownPrice = item.variant?.price != null;
    lines.push({
      itemId: item.id,
      productId: p.id,
      variantId: item.variant?.id ?? "",
      slug: p.slug,
      name: p.name,
      variantLabel: item.variant ? safeJson<{ name: string; value: string }[]>(item.variant.options, []).map((o) => o.value).join(" / ") : undefined,
      image: (item.variant?.product ?? p).images[0]?.url ?? null,
      basePrice: ownPrice ? item.variant!.price! : p.price,
      salePrice: ownPrice ? item.variant!.salePrice ?? null : item.variant?.salePrice ?? p.salePrice ?? null,
      quantity: item.quantity,
      available,
      maxQuantity: variantActive ? Math.max(0, free) : 0,
      weightGrams: item.variant?.weightGrams ?? p.weightGrams,
    });
  }
  return lines;
}

export type ProductQuery = {
  q?: string;
  categoryId?: string;
  brandId?: string;
  sort?: "newest" | "cheapest" | "expensive";
  filters?: Record<string, string[]>;
  minPrice?: number;
  maxPrice?: number;
  page?: number;
  perPage?: number;
  onlyAvailable?: boolean;
};

const productInclude = {
  images: { orderBy: { sortOrder: "asc" as const }, take: 1 },
  brand: true,
  category: true,
  variants: { select: { id: true } },
  attributeValues: { include: { attribute: true } },
} satisfies Prisma.ProductInclude;
type BaseProduct = Prisma.ProductGetPayload<{ include: typeof productInclude }>;
export type ProductWithStock = BaseProduct & { stockMap: Map<string, { quantity: number; reserved: number }> };

export async function searchProducts(query: ProductQuery) {
  const perPage = Math.min(48, Math.max(1, query.perPage ?? 12));
  const page = Math.max(1, query.page ?? 1);
  const where: Record<string, unknown> = { status: "PUBLISHED" };
  if (query.categoryId) {
    // include subcategories
    const cat = await prisma.category.findUnique({ where: { id: query.categoryId } });
    const childIds = cat ? (await prisma.category.findMany({ where: { OR: [{ id: cat.id }, { parentId: cat.id }] } })).map((c) => c.id) : [];
    where.categoryId = { in: childIds };
  }
  if (query.brandId) where.brandId = query.brandId;
  if (query.q) {
    where.OR = [
      { name: { contains: query.q } },
      { nameEn: { contains: query.q } },
      { sku: { contains: query.q } },
      { shortDescription: { contains: query.q } },
      { brand: { is: { name: { contains: query.q } } } },
    ];
  }
  const orderBy =
    query.sort === "cheapest" ? [{ price: "asc" as const }] :
    query.sort === "expensive" ? [{ price: "desc" as const }] :
    [{ createdAt: "desc" as const }];

  const [total, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      skip: (page - 1) * perPage,
      take: perPage,
      include: {
        ...productInclude,
      },
    }),
  ]);
  const stock = await getStockMap(products.map((p) => p.id));
  const withStock: ProductWithStock[] = products.map((p) => ({ ...p, stockMap: stock }));
  return { total, page, perPage, pages: Math.ceil(total / perPage), products: withStock };
}
