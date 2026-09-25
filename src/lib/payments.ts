/**
 * Payment provider abstraction for a Shaparak-connected PSP.
 * IMPORTANT: Shaparak is the network/ecosystem — there is no generic "Shaparak
 * API". The exact PSP adapter (Zarinpal, IDPay, Sep, Mellat, …) is inserted
 * once the merchant obtains official credentials + documentation. The bundled
 * "sandbox" adapter simulates a hosted gateway locally for development ONLY
 * and never fabricates real credentials or endpoints.
 */
import { prisma } from "@/lib/db";
import { generateToken } from "@/lib/crypto";
import { paymentSettings, getSettings } from "@/lib/settings";

export type PaymentConfig = Awaited<ReturnType<typeof paymentSettings>>;

export interface PaymentProvider {
  readonly key: string;
  /** Create a payment request → returns the redirect URL to the hosted gateway. */
  createPayment(args: { orderId: string; amount: number; callbackUrl: string; description: string }): Promise<{ ok: true; authority: string; redirectUrl: string } | { ok: false; error: string }>;
  /** Verify a callback server-side. MUST be idempotent. */
  verifyPayment(args: { authority: string; status: string }): Promise<{ ok: true; ref: string } | { ok: false; error: string }>;
  refundPayment?(args: { authority: string; amount: number }): Promise<{ ok: boolean; error?: string }>;
  getTransactionStatus?(authority: string): Promise<{ status: string }>;
  testConnection(): Promise<{ ok: boolean; message: string }>;
}

export function createPaymentProvider(cfg: PaymentConfig): PaymentProvider {
  switch (cfg.provider) {
    case "zarinpal":
      return new ZarinpalPlaceholder(cfg);
    default:
      return new SandboxProvider();
  }
}

/**
 * Sandbox provider — development only. Simulates the hosted-gateway redirect
 * flow with an internal authority so the full checkout → callback → verify
 * pipeline can be exercised end-to-end without touching card data.
 */
export class SandboxProvider implements PaymentProvider {
  readonly key = "sandbox";
  async createPayment(args: { orderId: string; amount: number; callbackUrl: string }) {
    const authority = generateToken(16);
    const base = new URL(args.callbackUrl).origin;
    return {
      ok: true as const,
      authority,
      redirectUrl: `${base}/payment/simulate?authority=${encodeURIComponent(authority)}&amount=${args.amount}&order=${encodeURIComponent(args.orderId)}`,
    };
  }
  async verifyPayment(args: { authority: string; status: string }) {
    if (args.status !== "OK") return { ok: false as const, error: "CANCELLED" };
    return { ok: true as const, ref: `SBX-${args.authority.slice(0, 10).toUpperCase()}` };
  }
  async testConnection() {
    return { ok: true, message: "Sandbox adapter active (development only — no real funds move)." };
  }
}

/**
 * Placeholder showing where a real PSP adapter plugs in. It intentionally
 * refuses to operate until official documentation + credentials are configured
 * via the admin panel/env — it will never invent endpoints or fake success.
 */
export class ZarinpalPlaceholder implements PaymentProvider {
  readonly key = "zarinpal";
  constructor(private cfg: PaymentConfig) {}
  async createPayment() {
    if (!this.cfg.merchantId || !this.cfg.gatewayUrl) {
      return { ok: false as const, error: "PAYMENT_NOT_CONFIGURED — official gateway credentials/documentation required" };
    }
    // Real adapter implementation goes here against the provider's OFFICIAL API.
    return { ok: false as const, error: "PSP adapter requires official API implementation" };
  }
  async verifyPayment() { return { ok: false as const, error: "PSP adapter requires official API implementation" }; }
  async testConnection() { return { ok: false, message: "Configure official PSP credentials + implement adapter per provider docs." }; }
}

/** Entry point used by checkout/callback routes. */
export async function activePaymentProvider() {
  const cfg = paymentSettings(await getSettings());
  return createPaymentProvider(cfg);
}

/**
 * Idempotent order finalization. Safe to call repeatedly (replayed callbacks,
 * double clicks): payment row status + DB transaction + unique constraints
 * guarantee one settlement, one stock deduction, one confirmation email.
 */
export async function finalizeOrderPayment(orderId: string, authority: string, ref: string, payload: unknown): Promise<{ ok: boolean; duplicate?: boolean; error?: string }> {
  return prisma.$transaction(async (tx) => {
    const attempt = await tx.paymentAttempt.findUnique({ where: { authority } });
    if (!attempt || attempt.orderId !== orderId) return { ok: false, error: "ATTEMPT_NOT_FOUND" };
    if (attempt.status === "VERIFIED") {
      // Already settled — verify the order actually reached PAID (crash recovery).
      const order = await tx.order.findUnique({ where: { id: orderId } });
      return { ok: order?.status === "PAID", duplicate: true };
    }

    const order = await tx.order.findUnique({ where: { id: orderId }, include: { items: true } });
    if (!order) return { ok: false, error: "ORDER_NOT_FOUND" };

    await tx.paymentAttempt.update({
      where: { id: attempt.id },
      data: { status: "VERIFIED", ref, verifiedAt: new Date(), payload: JSON.stringify(payload ?? {}) },
    });

    if (order.status === "PAID") return { ok: true, duplicate: true };

    // Convert reserved stock → sold (stock was reserved at order creation).
    for (const item of order.items) {
      const inv = await tx.inventoryItem.findFirst({
        where: { productId: item.productId ?? "", variantId: item.variantId ?? "" },
      });
      if (inv) {
        await tx.inventoryItem.update({
          where: { id: inv.id },
          data: { reserved: { decrement: item.quantity }, quantity: { decrement: item.quantity } },
        });
        await tx.inventoryMovement.create({
          data: { inventoryId: inv.id, delta: -item.quantity, reason: "ORDER_SOLD", orderId: order.id },
        });
      }
    }

    // Record coupon / gift card redemptions (already validated at checkout).
    if (order.couponCode) {
      const coupon = await tx.coupon.findUnique({ where: { code: order.couponCode } });
      if (coupon) {
        await tx.coupon.update({ where: { id: coupon.id }, data: { usedCount: { increment: 1 } } });
        await tx.couponRedemption.create({ data: { couponId: coupon.id, orderId: order.id, userId: order.userId } });
      }
    }
    if (order.giftCardCode && order.giftCardDiscount > 0) {
      const gift = await tx.giftCard.findUnique({ where: { code: order.giftCardCode } });
      if (gift) {
        await tx.giftCard.update({ where: { id: gift.id }, data: { balance: { decrement: order.giftCardDiscount } } });
        await tx.giftCardRedemption.create({
          data: { giftCardId: gift.id, orderId: order.id, amount: order.giftCardDiscount },
        });
      }
    }

    await tx.order.update({
      where: { id: order.id },
      data: { status: "PAID", paidAt: new Date() },
    });
    await tx.orderEvent.create({
      data: { orderId: order.id, type: "PAYMENT", message: `پرداخت با موفقیت تایید شد (${ref})`, actor: "payment-gateway" },
    });
    return { ok: true };
  });
}

export async function markPaymentFailed(orderId: string, authority: string, reason: string): Promise<void> {
  await prisma.paymentAttempt.updateMany({
    where: { authority, orderId },
    data: { status: "FAILED", payload: JSON.stringify({ error: reason }) },
  });
  await prisma.orderEvent.create({
    data: { orderId, type: "PAYMENT", message: `پرداخت ناموفق: ${reason}`, actor: "payment-gateway" },
  }).catch(() => {});
}
