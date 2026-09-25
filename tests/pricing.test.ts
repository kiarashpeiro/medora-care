import { describe, it, expect } from "vitest";
import { computeOrderTotals, couponEligibility, effectiveUnitPrice } from "@/lib/pricing";

const baseItems = [
  { productId: "p1", variantId: "", name: "A", basePrice: 100000, salePrice: 80000, quantity: 2, available: true },
  { productId: "p2", variantId: "", name: "B", basePrice: 50000, quantity: 1, available: true },
];

describe("pricing engine (server-side totals)", () => {
  it("prices lines from catalog truth", () => {
    const res = computeOrderTotals({ items: baseItems, shippingCost: 0 });
    expect(res.subtotal).toBe(250000);
    expect(res.productDiscount).toBe(40000);
    expect(res.total).toBe(210000);
  });

  it("never trusts client values — recomputes everything", () => {
    const res = computeOrderTotals({ items: baseItems, shippingCost: 50000 });
    expect(res.total).toBe(260000);
  });

  it("applies percentage coupon with cap", () => {
    const coupon = { code: "SAVE10", type: "PERCENT" as const, value: 10, minOrder: 0, maxDiscount: 10000, isActive: true };
    const res = computeOrderTotals({ items: baseItems, coupon, shippingCost: 0 });
    // afterProduct = 210000 → 10% = 21000 → capped at 10000
    expect(res.couponDiscount).toBe(10000);
    expect(res.total).toBe(200000);
  });

  it("rejects coupon below minimum order", () => {
    const coupon = { code: "MIN", type: "PERCENT" as const, value: 50, minOrder: 500000, isActive: true };
    const res = computeOrderTotals({ items: baseItems, coupon, shippingCost: 0 });
    expect(res.couponDiscount).toBe(0);
  });

  it("applies gift card and floors total at zero", () => {
    const res = computeOrderTotals({ items: baseItems, shippingCost: 0, giftCardBalance: 999999 });
    expect(res.giftCardDiscount).toBe(210000);
    expect(res.total).toBe(0);
  });

  it("computes integer tax", () => {
    const res = computeOrderTotals({ items: baseItems, shippingCost: 0, taxRules: [{ name: "VAT", rateBp: 900 }] });
    expect(res.taxTotal).toBe(18900);
    expect(res.total).toBe(228900);
  });

  it("coupon scope restricts to listed products", () => {
    const coupon = { code: "P1ONLY", type: "PERCENT" as const, value: 50, minOrder: 0, isActive: true, scope: { productIds: ["p1"] } };
    const eligible = couponEligibility({ ...coupon, isActive: true }, 210000, ["p1", "p2"], []);
    expect(eligible.eligible).toBe(true);
    const res = computeOrderTotals({ items: baseItems, coupon, shippingCost: 0 });
    // scoped subtotal = 160000 → 50% = 80000 (≤ subtotal)
    expect(res.couponDiscount).toBe(80000);
  });

  it("effectiveUnitPrice only honors lower sale price", () => {
    expect(effectiveUnitPrice(100000, 80000)).toBe(80000);
    expect(effectiveUnitPrice(100000, 150000)).toBe(100000);
  });
});
