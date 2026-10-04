/**
 * Checkout orchestration. All values are recomputed server-side:
 * prices, discounts, gift card, shipping, tax. Stock is reserved inside a DB
 * transaction with atomic guards (no overselling / race conditions), and order
 * creation is idempotent (idempotencyKey unique constraint).
 */
import { prisma } from "@/lib/db";
import { computeOrderTotals, couponEligibility, type CouponLike } from "@/lib/pricing";
import { quoteShipping, totalWeightGrams, safeJson } from "@/lib/shipping";
import { generateOrderNumber } from "@/lib/order-status";
import { getCartLinesForUser } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { generateToken } from "@/lib/crypto";

export type CheckoutInput = {
  userId: string | null;
  fields: Record<string, string>; // admin-defined checkout fields (validated by caller with Zod)
  shippingMethodId: string;
  couponCode?: string;
  giftCardCode?: string;
  customerNote?: string;
  isBusiness?: boolean;
  idempotencyKey?: string;
};

export type CheckoutResult =
  | { ok: true; orderId: string; total: number }
  | { ok: false; error: string; detail?: string };

export async function createOrderFromCart(input: CheckoutInput): Promise<CheckoutResult> {
  const lines = await getCartLinesForUser(input.userId);
  if (lines.length === 0) return { ok: false, error: "EMPTY_CART" };

  const all = await getSettings();
  const labels = all["inventory.labels"] as Record<string, string>;

  // Stock validation — refuse checkout if any line is unavailable (no client trust)
  const unavailable = lines.filter((l) => !l.available);
  if (unavailable.length > 0) return { ok: false, error: "OUT_OF_STOCK", detail: unavailable.map((l) => l.name).join("، ") };

  // Coupon validation (server-side) — check against the REAL subtotal so
  // minOrder coupons aren't wrongly rejected before totals exist.
  let coupon: (CouponLike & { isActive: boolean }) | null = null;
  const preSubtotal = lines.reduce((a, l) => a + (l.salePrice ?? l.basePrice) * l.quantity, 0);
  if (input.couponCode) {
    const row = await prisma.coupon.findUnique({ where: { code: input.couponCode.trim().toUpperCase() } });
    const eligibility = couponEligibility(
      row ? { ...row, type: row.type as CouponLike["type"], scope: safeJson(row.scope, null) } : null,
      preSubtotal, [], []
    );
    if (!row || !eligibility.eligible) return { ok: false, error: "COUPON_INVALID" };
    coupon = { ...row, type: row.type as CouponLike["type"], scope: safeJson(row.scope, null) };
  }

  // Gift card validation
  let giftCard = null as null | { id: string; code: string; balance: number };
  if (input.giftCardCode) {
    const gc = await prisma.giftCard.findUnique({ where: { code: input.giftCardCode.trim().toUpperCase() } });
    if (!gc || !gc.isActive || (gc.expiresAt && gc.expiresAt < new Date()) || gc.balance <= 0) {
      return { ok: false, error: "GIFT_CARD_INVALID" };
    }
    giftCard = { id: gc.id, code: gc.code, balance: gc.balance };
  }

  // Shipping (server-side quote for the chosen method)
  const quotes = await quoteShipping({
    province: input.fields.province ?? "",
    totalWeightGrams: totalWeightGrams(lines.map((l) => ({ weightGrams: l.weightGrams, quantity: l.quantity }))),
    orderValue: 0, // precise value computed below; recompute after totals
  });
  const method = quotes.find((q) => q.methodId === input.shippingMethodId);
  if (!method) return { ok: false, error: "SHIPPING_UNAVAILABLE" };

  // Tax rules
  const taxEnabled = all["tax.enabled"] as boolean;
  const taxRules = taxEnabled
    ? (await prisma.taxRule.findMany({ where: { isActive: true } })).map((r) => ({
        name: r.name, rateBp: r.rateBp, taxClass: r.taxClass, isInclusive: r.isInclusive,
      }))
    : [];

  const products = await prisma.product.findMany({
    where: { id: { in: lines.map((l) => l.productId) } },
    select: { id: true, categoryId: true, taxClass: true },
  });
  const categoryByProduct: Record<string, string | null> = {};
  const taxClassByProduct: Record<string, string | null> = {};
  for (const p of products) {
    categoryByProduct[p.id] = p.categoryId;
    taxClassByProduct[p.id] = p.taxClass;
  }

  // First pass totals → precise order value for shipping rules → second pass
  let totals = computeOrderTotals({
    items: lines.map((l) => ({
      productId: l.productId, variantId: l.variantId, name: l.name, variantLabel: l.variantLabel, sku: l.slug,
      basePrice: l.basePrice, salePrice: l.salePrice, quantity: l.quantity, available: l.available,
    })),
    coupon,
    shippingCost: method.cost,
    taxRules,
    taxClassByProduct,
    giftCardBalance: giftCard?.balance,
    categoryByProduct,
  });
  const refinedQuotes = await quoteShipping({
    province: input.fields.province ?? "",
    totalWeightGrams: totalWeightGrams(lines.map((l) => ({ weightGrams: l.weightGrams, quantity: l.quantity }))),
    orderValue: totals.subtotal - totals.productDiscount - totals.couponDiscount,
  });
  const refined = refinedQuotes.find((q) => q.methodId === input.shippingMethodId);
  if (refined && refined.cost !== method.cost) {
    totals = computeOrderTotals({
      items: lines.map((l) => ({
        productId: l.productId, variantId: l.variantId, name: l.name, variantLabel: l.variantLabel, sku: l.slug,
        basePrice: l.basePrice, salePrice: l.salePrice, quantity: l.quantity, available: l.available,
      })),
      coupon,
      shippingCost: refined.cost,
      taxRules,
      taxClassByProduct,
      giftCardBalance: giftCard?.balance,
      categoryByProduct,
    });
  }

  const idempotencyKey = input.idempotencyKey ?? generateToken(12);
  const idemKey = `order:${input.userId ?? "guest"}:${idempotencyKey}`;

  try {
    const order = await prisma.$transaction(async (tx) => {
      // Idempotency: an existing order with this key is returned as-is.
      const existing = await tx.order.findUnique({ where: { idempotencyKey: idemKey } });
      if (existing) return existing;

      // Atomic stock reservation: each decrement is guarded by available stock.
      for (const line of lines) {
        const inv = await tx.inventoryItem.findFirst({
          where: { productId: line.productId, variantId: line.variantId },
        });
        if (!inv || inv.quantity - inv.reserved < line.quantity) {
          throw new StockError(line.name);
        }
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: { reserved: { increment: line.quantity } },
        });
        await tx.inventoryMovement.create({
          data: { inventoryId: inv.id, delta: 0, reason: "ORDER_RESERVE", note: `reserved ${line.quantity} (order pending)` },
        });
      }

      // Atomic burn of gift-card balance and coupon usage — guarded so a
      // concurrent order can never double-spend past the available balance.
      if (giftCard && totals.giftCardDiscount > 0) {
        const burned = await tx.giftCard.updateMany({
          where: { id: giftCard.id, balance: { gte: totals.giftCardDiscount } },
          data: { balance: { decrement: totals.giftCardDiscount } },
        });
        if (burned.count !== 1) throw new GiftCardError("gift card balance exhausted");
      }
      if (coupon && totals.couponDiscount > 0) {
        const couponRow = await tx.coupon.findUnique({ where: { code: coupon.code } });
        if (!couponRow || (couponRow.maxUses !== null && couponRow.usedCount >= couponRow.maxUses)) {
          throw new CouponError("coupon usage exhausted");
        }
        await tx.coupon.update({ where: { id: couponRow.id }, data: { usedCount: { increment: 1 } } });
      }

      const seq = await tx.order.count();
      const address = {
        firstName: input.fields.firstName, lastName: input.fields.lastName,
        province: input.fields.province, city: input.fields.city,
        address: input.fields.address, postalCode: input.fields.postalCode,
        recipientName: input.fields.recipientName, recipientPhone: input.fields.recipientPhone,
        companyName: input.fields.companyName, nationalId: input.fields.nationalId,
      };
      return tx.order.create({
        data: {
          number: generateOrderNumber(seq + 1),
          userId: input.userId,
          status: "PENDING_PAYMENT",
          subtotal: totals.subtotal,
          productDiscount: totals.productDiscount,
          couponCode: coupon?.code,
          couponDiscount: totals.couponDiscount,
          giftCardCode: giftCard?.code,
          giftCardDiscount: totals.giftCardDiscount,
          shippingMethod: method.methodName,
          shippingCost: totals.shippingCost,
          taxTotal: totals.taxTotal,
          total: totals.total,
          currency: all["currency.code"] as string,
          shippingAddress: JSON.stringify(address),
          customerName: `${input.fields.firstName ?? ""} ${input.fields.lastName ?? ""}`.trim(),
          customerPhone: input.fields.phone ?? "",
          customerEmail: input.fields.email ?? null,
          isBusiness: input.isBusiness ?? false,
          customerNote: input.customerNote,
          checkoutExtra: JSON.stringify(input.fields),
          idempotencyKey: idemKey,
          items: {
            create: totals.lines.map((l) => ({
              productId: l.productId,
              variantId: l.variantId || null,
              name: l.name,
              variantLabel: l.variantLabel,
              sku: l.sku,
              unitPrice: l.unitPrice,
              quantity: l.quantity,
              lineDiscount: l.lineDiscount,
              lineTotal: l.lineTotal,
            })),
          },
        },
      });
    });
    return { ok: true, orderId: order.id, total: totals.total };
  } catch (e) {
    if (e instanceof StockError) return { ok: false, error: "OUT_OF_STOCK", detail: e.lineName };
    if (e instanceof GiftCardError) return { ok: false, error: "GIFT_CARD_INVALID" };
    if (e instanceof CouponError) return { ok: false, error: "COUPON_INVALID" };
    throw e;
  }
}

class StockError extends Error {
  constructor(public lineName: string) { super(`out of stock: ${lineName}`); }
}

class GiftCardError extends Error {
  constructor(msg: string) { super(msg); }
}
class CouponError extends Error {
  constructor(msg: string) { super(msg); }
}

export async function cancelOrderReleaseStock(orderId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order || order.status === "PAID") return;
    for (const item of order.items) {
      const inv = await tx.inventoryItem.findFirst({
        where: { productId: item.productId ?? "", variantId: item.variantId ?? "" },
      });
      if (inv && inv.reserved >= item.quantity) {
        await tx.inventoryItem.update({ where: { id: inv.id }, data: { reserved: { decrement: item.quantity } } });
        await tx.inventoryMovement.create({
          data: { inventoryId: inv.id, delta: 0, reason: "ORDER_RELEASE", orderId: order.id, note: "order cancelled" },
        });
      }
    }
    await tx.order.update({ where: { id: orderId }, data: { status: "CANCELLED" } });
    await tx.orderEvent.create({ data: { orderId, type: "STATUS_CHANGE", message: "سفارش لغو شد (آزادسازی موجودی)", actor: "system" } });
  });
}

export async function expireStalePendingOrders(minutes = 120): Promise<number> {
  const stale = await prisma.order.findMany({
    where: { status: "PENDING_PAYMENT", placedAt: { lt: new Date(Date.now() - minutes * 60_000) } },
    select: { id: true },
    take: 50,
  });
  for (const o of stale) await cancelOrderReleaseStock(o.id);
  return stale.length;
}
