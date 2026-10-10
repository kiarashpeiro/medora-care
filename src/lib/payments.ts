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
import { moveOrderStock } from "@/lib/order-stock";

const PAYABLE_STATUSES = new Set(["PENDING_PAYMENT", "PAYMENT_FAILED", "AWAITING_CONTACT"]);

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

/** Normalized provider key; empty means "no gateway" (manual orders). */
export function providerKey(cfg: { provider?: string | null }): string {
  return String(cfg.provider ?? "").trim().toLowerCase() || "sandbox";
}

export function createPaymentProvider(cfg: PaymentConfig): PaymentProvider {
  const key = providerKey(cfg);
  switch (key) {
    case "zarinpal":
      return new ZarinpalPlaceholder(cfg);
    case "sandbox":
      return new SandboxProvider();
    default:
      // Never fall back to the simulator: an unknown key must not settle orders.
      return new UnsupportedProvider(key);
  }
}

/** Refuses everything — used for unrecognized provider keys. */
export class UnsupportedProvider implements PaymentProvider {
  constructor(readonly key: string) {}
  async createPayment() { return { ok: false as const, error: `UNSUPPORTED_PROVIDER (${this.key})` }; }
  async verifyPayment() { return { ok: false as const, error: "UNSUPPORTED_PROVIDER" }; }
  async testConnection() { return { ok: false, message: `درگاه «${this.key}» پشتیبانی نمی‌شود — مقدار provider را بررسی کنید (sandbox یا zarinpal).` }; }
}

/** The simulator may only settle payments outside production (or when explicitly allowed). */
export function sandboxAllowed(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.MEDORA_ALLOW_SANDBOX === "1";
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
    if (!sandboxAllowed()) return { ok: false as const, error: "SANDBOX_DISABLED" };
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
    if (!PAYABLE_STATUSES.has(order.status)) {
      // Money arrived for an order that was already cancelled/expired: keep the
      // attempt as VERIFIED for the record, flag it for a refund, touch nothing else.
      await tx.orderEvent.create({
        data: { orderId: order.id, type: "PAYMENT", message: `پرداخت پس از لغو سفارش دریافت شد (${ref}) — نیاز به بازپرداخت یا بررسی دستی`, actor: "payment-gateway" },
      });
      return { ok: false, error: "ORDER_NOT_PAYABLE" };
    }

    // Reserved stock → sold (stock was reserved at order creation).
    await moveOrderStock(tx, order, "SOLD");

    // Coupon/gift-card burn happens at ORDER CREATION (guarded transaction in
    // createOrderFromCart) — NOT here. Burning again at payment would double-spend.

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
