/**
 * Server-side pricing engine — pure functions (unit-testable).
 * ALL money is integer minor units. The client never supplies prices,
 * discounts, stock or totals; everything is recomputed here.
 */
import { bp } from "@/lib/money";

export type PricedLine = {
  productId: string;
  variantId: string; // "" = base product
  name: string;
  variantLabel?: string;
  sku?: string;
  unitPrice: number; // effective unit price after product-level discount
  basePrice: number;
  salePrice?: number | null;
  quantity: number;
  lineDiscount: number;
  lineTotal: number;
  available: boolean;
};

export type CouponLike = {
  code: string;
  type: "PERCENT" | "FIXED";
  value: number;
  minOrder: number;
  maxDiscount?: number | null;
  scope?: { productIds?: string[]; categoryIds?: string[] } | null;
};

export type TaxRuleLike = { name: string; rateBp: number; taxClass?: string | null; isInclusive?: boolean };

export type PriceResult = {
  lines: PricedLine[];
  subtotal: number; // sum of base prices * qty
  productDiscount: number; // sale-price savings
  couponDiscount: number;
  giftCardDiscount: number;
  shippingCost: number;
  taxTotal: number;
  total: number; // what the customer pays after gift card
  giftCardApplied: number;
};

export function effectiveUnitPrice(basePrice: number, salePrice?: number | null): number {
  return salePrice != null && salePrice > 0 && salePrice < basePrice ? salePrice : basePrice;
}

/** Price each line from catalog truth (base/sale prices). */
export function priceLines(
  items: Array<{
    productId: string; variantId: string; name: string; variantLabel?: string; sku?: string;
    basePrice: number; salePrice?: number | null; quantity: number; available: boolean;
  }>
): PricedLine[] {
  return items.map((it) => {
    const unitPrice = effectiveUnitPrice(it.basePrice, it.salePrice);
    const lineTotal = unitPrice * it.quantity;
    return {
      productId: it.productId,
      variantId: it.variantId,
      name: it.name,
      variantLabel: it.variantLabel,
      sku: it.sku,
      unitPrice,
      basePrice: it.basePrice,
      salePrice: it.salePrice ?? null,
      quantity: it.quantity,
      lineDiscount: (it.basePrice - unitPrice) * it.quantity,
      lineTotal,
      available: it.available,
    };
  });
}

/** Does the coupon apply to this cart? Scope + date-window + min order + uses. */
export function couponEligibility(
  coupon: (CouponLike & { isActive: boolean; startsAt?: Date | null; endsAt?: Date | null; maxUses?: number | null; usedCount?: number }) | null,
  subtotal: number,
  lineProductIds: string[],
  lineCategoryIds: string[]
): { eligible: boolean; reason?: string } {
  if (!coupon) return { eligible: false, reason: "NOT_FOUND" };
  if (coupon.isActive === false) return { eligible: false, reason: "INACTIVE" };
  const now = Date.now();
  if (coupon.startsAt && coupon.startsAt.getTime() > now) return { eligible: false, reason: "NOT_STARTED" };
  if (coupon.endsAt && coupon.endsAt.getTime() < now) return { eligible: false, reason: "EXPIRED" };
  if (coupon.maxUses != null && (coupon.usedCount ?? 0) >= coupon.maxUses) return { eligible: false, reason: "MAX_USES" };
  if (subtotal < coupon.minOrder) return { eligible: false, reason: "MIN_ORDER" };
  const scope = coupon.scope ?? null;
  if (scope && (scope.productIds?.length || scope.categoryIds?.length)) {
    const pidOk = scope.productIds?.some((id) => lineProductIds.includes(id)) ?? false;
    const catOk = scope.categoryIds?.some((id) => lineCategoryIds.includes(id)) ?? false;
    if (!pidOk && !catOk) return { eligible: false, reason: "SCOPE" };
  }
  return { eligible: true };
}

export function couponDiscountFor(coupon: CouponLike, subtotal: number, scopedSubtotal: number): number {
  let d = coupon.type === "PERCENT" ? bp(scopedSubtotal, coupon.value * 100) : coupon.value;
  if (coupon.maxDiscount != null && coupon.maxDiscount > 0) d = Math.min(d, coupon.maxDiscount);
  return Math.max(0, Math.min(d, subtotal));
}

export function computeTax(taxRules: TaxRuleLike[], lines: PricedLine[], taxClassByProduct: Record<string, string | null>): number {
  let total = 0;
  for (const line of lines) {
    const cls = taxClassByProduct[line.productId] ?? null;
    for (const rule of taxRules) {
      if (rule.taxClass && rule.taxClass !== cls) continue;
      total += bp(line.lineTotal, rule.rateBp);
    }
  }
  return total;
}

/**
 * Full server-side order calculation. Order of operations:
 * product sale prices → coupon (scoped) → shipping → tax → gift card → total.
 */
export function computeOrderTotals(args: {
  items: Parameters<typeof priceLines>[0];
  coupon?: (CouponLike & { isActive: boolean; startsAt?: Date | null; endsAt?: Date | null; maxUses?: number | null; usedCount?: number }) | null;
  shippingCost: number;
  taxRules?: TaxRuleLike[];
  taxClassByProduct?: Record<string, string | null>;
  giftCardBalance?: number;
  categoryByProduct?: Record<string, string | null>;
}): PriceResult {
  const lines = priceLines(args.items);
  const subtotal = lines.reduce((a, l) => a + l.basePrice * l.quantity, 0);
  const productDiscount = lines.reduce((a, l) => a + l.lineDiscount, 0);
  const afterProduct = subtotal - productDiscount;

  let couponDiscount = 0;
  if (args.coupon) {
    const eligibility = couponEligibility(
      args.coupon,
      afterProduct,
      lines.map((l) => l.productId),
      lines.map((l) => args.categoryByProduct?.[l.productId] ?? "")
    );
    if (eligibility.eligible) {
      const scope = args.coupon.scope;
      const scoped =
        scope && (scope.productIds?.length || scope.categoryIds?.length)
          ? lines
              .filter((l) => scope.productIds?.includes(l.productId) || scope.categoryIds?.includes(args.categoryByProduct?.[l.productId] ?? ""))
              .reduce((a, l) => a + l.lineTotal, 0)
          : afterProduct;
      couponDiscount = couponDiscountFor(args.coupon, afterProduct, scoped);
    }
  }

  const afterCoupon = afterProduct - couponDiscount;
  const taxTotal = computeTax(args.taxRules ?? [], lines, args.taxClassByProduct ?? {});
  const shippingCost = Math.max(0, Math.round(args.shippingCost));
  const payable = afterCoupon + shippingCost + taxTotal;

  let giftCardApplied = 0;
  if (args.giftCardBalance && args.giftCardBalance > 0) {
    giftCardApplied = Math.min(args.giftCardBalance, payable);
  }
  const total = payable - giftCardApplied;

  return {
    lines,
    subtotal,
    productDiscount,
    couponDiscount,
    giftCardDiscount: giftCardApplied,
    shippingCost,
    taxTotal,
    total: Math.max(0, total),
    giftCardApplied,
  };
}
