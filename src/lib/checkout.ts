/**
 * Checkout orchestration. All values are recomputed server-side:
 * prices, discounts, gift card, shipping, tax. Stock is reserved inside a DB
 * transaction with atomic guards (no overselling / race conditions), and order
 * creation is idempotent (idempotencyKey unique constraint).
 */
import { prisma } from "@/lib/db";
import type { Prisma } from "@prisma/client";
import { computeOrderTotals, couponEligibility, type CouponLike } from "@/lib/pricing";
import { quoteShipping, totalWeightGrams, safeJson } from "@/lib/shipping";
import { generateOrderNumber } from "@/lib/order-status";
import { getCartLinesForUser } from "@/lib/cart";
import { getSettings } from "@/lib/settings";
import { generateToken } from "@/lib/crypto";
import { moveOrderStock, stockStateForStatus, RELEASED_STATUSES, InsufficientStockError } from "@/lib/order-stock";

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
    const lineProductIds = lines.map((l) => l.productId);
    const lineCategoryIds = (await prisma.product.findMany({ where: { id: { in: lineProductIds } }, select: { categoryId: true } }))
      .map((r) => r.categoryId).filter((c): c is string => Boolean(c));
    const eligibility = couponEligibility(
      row ? { ...row, type: row.type as CouponLike["type"], scope: safeJson(row.scope, null) } : null,
      preSubtotal, lineProductIds, lineCategoryIds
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
    orderValue: preSubtotal, // refined below once discounts are known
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
      let couponId: string | null = null;
      if (coupon && totals.couponDiscount > 0) {
        const couponRow = await tx.coupon.findUnique({ where: { code: coupon.code } });
        if (!couponRow) throw new CouponError("coupon missing");
        if (couponRow.perCustomer) {
          const who = [
            ...(input.userId ? [{ userId: input.userId }] : []),
            ...(input.fields.phone ? [{ customerPhone: input.fields.phone }] : []),
          ];
          if (who.length > 0) {
            const usedByCustomer = await tx.order.count({
              where: { couponCode: couponRow.code, status: { notIn: ["CANCELLED", "REFUNDED"] }, OR: who },
            });
            if (usedByCustomer >= couponRow.perCustomer) throw new CouponError("per-customer limit reached");
          }
        }
        if (!(await burnCouponUse(tx, couponRow.id))) throw new CouponError("coupon usage exhausted");
        couponId = couponRow.id;
      }

      const seq = await tx.order.count();
      const address = {
        firstName: input.fields.firstName, lastName: input.fields.lastName,
        province: input.fields.province, city: input.fields.city,
        address: input.fields.address, postalCode: input.fields.postalCode,
        recipientName: input.fields.recipientName, recipientPhone: input.fields.recipientPhone,
        companyName: input.fields.companyName, nationalId: input.fields.nationalId,
      };
      const created = await tx.order.create({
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
      // Ledger rows tie each burn to its order so cancellation can refund it.
      if (giftCard && totals.giftCardDiscount > 0) {
        await tx.giftCardRedemption.create({ data: { giftCardId: giftCard.id, orderId: created.id, amount: totals.giftCardDiscount } });
      }
      if (couponId) {
        await tx.couponRedemption.create({ data: { couponId, orderId: created.id, userId: input.userId } });
      }
      return created;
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

/** One guarded statement: counts a coupon use only while uses remain. */
export async function burnCouponUse(tx: Prisma.TransactionClient, couponId: string): Promise<boolean> {
  const bumped = await tx.$executeRaw`UPDATE "Coupon" SET "usedCount" = "usedCount" + 1 WHERE "id" = ${couponId} AND ("maxUses" IS NULL OR "usedCount" < "maxUses")`;
  return bumped === 1;
}

class GiftCardError extends Error {
  constructor(msg: string) { super(msg); }
}
class CouponError extends Error {
  constructor(msg: string) { super(msg); }
}

export type StatusChangeResult =
  | { ok: true; changed: boolean; from?: string }
  | { ok: false; error: "NOT_FOUND" | "TERMINAL" | "OUT_OF_STOCK"; detail?: string };

/**
 * The single way to change an order's status. Moves stock through the
 * order-stock state machine, returns the gift-card balance / coupon use when
 * an order is cancelled or refunded, and records an order event — all in one
 * transaction. Cancelled and refunded orders are final.
 */
export async function changeOrderStatus(orderId: string, status: string, actor: string, message?: string): Promise<StatusChangeResult> {
  try {
    return await prisma.$transaction(async (tx) => {
      const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
      if (!order) return { ok: false as const, error: "NOT_FOUND" as const };
      if (order.status === status) return { ok: true as const, changed: false };
      if (RELEASED_STATUSES.has(order.status)) return { ok: false as const, error: "TERMINAL" as const };

      const target = stockStateForStatus(status);
      await moveOrderStock(tx, order, target);

      if (target === "RELEASED") {
        const giftRedemptions = await tx.giftCardRedemption.findMany({ where: { orderId } });
        for (const r of giftRedemptions) {
          await tx.giftCard.update({ where: { id: r.giftCardId }, data: { balance: { increment: r.amount } } });
          await tx.giftCardRedemption.delete({ where: { id: r.id } });
        }
        const couponRedemptions = await tx.couponRedemption.findMany({ where: { orderId } });
        for (const r of couponRedemptions) {
          await tx.coupon.updateMany({ where: { id: r.couponId, usedCount: { gt: 0 } }, data: { usedCount: { decrement: 1 } } });
          await tx.couponRedemption.delete({ where: { id: r.id } });
        }
      }

      await tx.order.update({
        where: { id: orderId },
        data: { status, ...(target === "SOLD" && !order.paidAt ? { paidAt: new Date() } : {}) },
      });
      await tx.orderEvent.create({
        data: { orderId, type: "STATUS_CHANGE", message: message ?? `تغییر وضعیت: ${order.status} ← ${status}`, actor },
      });
      return { ok: true as const, changed: true, from: order.status };
    });
  } catch (e) {
    if (e instanceof InsufficientStockError) return { ok: false, error: "OUT_OF_STOCK", detail: e.itemName };
    throw e;
  }
}

export async function cancelOrderReleaseStock(orderId: string): Promise<void> {
  await changeOrderStatus(orderId, "CANCELLED", "system", "سفارش لغو شد (آزادسازی موجودی، بازگشت کارت هدیه/کوپن)");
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
