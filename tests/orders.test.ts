/** Order status ↔ stock ↔ gift-card/coupon ledger, payments and captcha — against a scratch SQLite DB. */
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { execSync } from "child_process";
import path from "path";
import fs from "fs";

const scratch = path.join(__dirname, "scratch-orders.db");
process.env.DATABASE_URL = `file:${scratch.replace(/\\/g, "/")}`;

beforeAll(() => {
  fs.rmSync(scratch, { force: true });
  execSync(`npx prisma db push --skip-generate`, { cwd: path.join(__dirname, ".."), env: process.env, stdio: "ignore" });
});

afterAll(async () => {
  const { prisma } = await import("@/lib/db");
  await prisma.$disconnect();
  fs.rmSync(scratch, { force: true });
});

let seq = 0;
async function makeOrder(opts: { status: string; qty: number; stock: { quantity: number; reserved: number }; giftCard?: number }) {
  const { prisma } = await import("@/lib/db");
  seq++;
  const product = await prisma.product.create({
    data: { slug: `p-${Date.now()}-${seq}`, name: `P${seq}`, price: 1000, inventory: { create: { variantId: "", quantity: opts.stock.quantity, reserved: opts.stock.reserved } } },
    include: { inventory: true },
  });
  const order = await prisma.order.create({
    data: {
      number: `T-${Date.now()}-${seq}`, status: opts.status, subtotal: 1000 * opts.qty, total: 1000 * opts.qty,
      shippingAddress: "{}", customerName: "t", customerPhone: "09120000000",
      items: { create: [{ productId: product.id, name: product.name, unitPrice: 1000, quantity: opts.qty, lineTotal: 1000 * opts.qty }] },
    },
  });
  let giftCardId: string | undefined;
  if (opts.giftCard) {
    const gc = await prisma.giftCard.create({ data: { code: `GC${Date.now()}${seq}`, initialAmount: 5000, balance: 5000 - opts.giftCard } });
    await prisma.giftCardRedemption.create({ data: { giftCardId: gc.id, orderId: order.id, amount: opts.giftCard } });
    giftCardId = gc.id;
  }
  return { order, invId: product.inventory[0].id, giftCardId };
}

async function inv(id: string) {
  const { prisma } = await import("@/lib/db");
  const r = await prisma.inventoryItem.findUniqueOrThrow({ where: { id } });
  return { quantity: r.quantity, reserved: r.reserved };
}

describe("order status ↔ stock state machine", () => {
  it("manual order: confirm → sold once, ship → no change, cancel → restocked + gift card back, then final", async () => {
    const { changeOrderStatus } = await import("@/lib/checkout");
    const { prisma } = await import("@/lib/db");
    const { order, invId, giftCardId } = await makeOrder({ status: "AWAITING_CONTACT", qty: 2, stock: { quantity: 10, reserved: 2 }, giftCard: 1500 });

    expect(await changeOrderStatus(order.id, "PAID", "test")).toMatchObject({ ok: true, changed: true });
    expect(await inv(invId)).toEqual({ quantity: 8, reserved: 0 });

    await changeOrderStatus(order.id, "SHIPPED", "test");
    expect(await inv(invId)).toEqual({ quantity: 8, reserved: 0 });

    await changeOrderStatus(order.id, "CANCELLED", "test");
    expect(await inv(invId)).toEqual({ quantity: 10, reserved: 0 });
    expect((await prisma.giftCard.findUniqueOrThrow({ where: { id: giftCardId! } })).balance).toBe(5000);

    expect(await changeOrderStatus(order.id, "PAID", "test")).toEqual({ ok: false, error: "TERMINAL" });
    expect(await inv(invId)).toEqual({ quantity: 10, reserved: 0 });
  });

  it("cancelling a paid order does not release other customers' reservations", async () => {
    const { changeOrderStatus } = await import("@/lib/checkout");
    // This order (1 unit) + another customer's reservation (1 unit) share stock.
    const { order, invId } = await makeOrder({ status: "PENDING_PAYMENT", qty: 1, stock: { quantity: 5, reserved: 2 } });
    await changeOrderStatus(order.id, "PROCESSING", "test");
    expect(await inv(invId)).toEqual({ quantity: 4, reserved: 1 });
    await changeOrderStatus(order.id, "CANCELLED", "test");
    expect(await inv(invId)).toEqual({ quantity: 5, reserved: 1 }); // the other reservation is intact
  });

  it("cancelling an unpaid order releases only its own reservation, once", async () => {
    const { changeOrderStatus, cancelOrderReleaseStock } = await import("@/lib/checkout");
    const { order, invId } = await makeOrder({ status: "PENDING_PAYMENT", qty: 3, stock: { quantity: 9, reserved: 4 } });
    await cancelOrderReleaseStock(order.id);
    await cancelOrderReleaseStock(order.id); // repeated (expiry job + admin) must be a no-op
    expect(await inv(invId)).toEqual({ quantity: 9, reserved: 1 });
    expect(await changeOrderStatus(order.id, "CANCELLED", "test")).toEqual({ ok: true, changed: false });
    expect(await changeOrderStatus(order.id, "PENDING_PAYMENT", "test")).toEqual({ ok: false, error: "TERMINAL" });
    expect(await inv(invId)).toEqual({ quantity: 9, reserved: 1 });
  });
});

describe("gateway payment settlement", () => {
  it("settles a pending order exactly once", async () => {
    const { finalizeOrderPayment } = await import("@/lib/payments");
    const { prisma } = await import("@/lib/db");
    const { order, invId } = await makeOrder({ status: "PENDING_PAYMENT", qty: 1, stock: { quantity: 3, reserved: 1 } });
    await prisma.paymentAttempt.create({ data: { orderId: order.id, provider: "zarinpal", amount: 1000, authority: `A-${order.id}`, status: "REDIRECTED" } });
    expect(await finalizeOrderPayment(order.id, `A-${order.id}`, "REF1", {})).toMatchObject({ ok: true });
    expect(await finalizeOrderPayment(order.id, `A-${order.id}`, "REF1", {})).toMatchObject({ duplicate: true });
    expect(await inv(invId)).toEqual({ quantity: 2, reserved: 0 });
  });

  it("a payment arriving after the order was cancelled is flagged, not settled", async () => {
    const { finalizeOrderPayment } = await import("@/lib/payments");
    const { cancelOrderReleaseStock } = await import("@/lib/checkout");
    const { prisma } = await import("@/lib/db");
    const { order, invId } = await makeOrder({ status: "PENDING_PAYMENT", qty: 1, stock: { quantity: 3, reserved: 1 } });
    await prisma.paymentAttempt.create({ data: { orderId: order.id, provider: "zarinpal", amount: 1000, authority: `B-${order.id}`, status: "REDIRECTED" } });
    await cancelOrderReleaseStock(order.id);
    expect(await finalizeOrderPayment(order.id, `B-${order.id}`, "REF2", {})).toEqual({ ok: false, error: "ORDER_NOT_PAYABLE" });
    expect(await inv(invId)).toEqual({ quantity: 3, reserved: 0 });
    expect((await prisma.order.findUniqueOrThrow({ where: { id: order.id } })).status).toBe("CANCELLED");
  });

  it("unknown provider keys never fall back to the simulator", async () => {
    const { createPaymentProvider, providerKey } = await import("@/lib/payments");
    const cfg = (provider: string) => ({ provider } as Parameters<typeof createPaymentProvider>[0]);
    expect(createPaymentProvider(cfg("mellat")).key).toBe("mellat");
    expect((await createPaymentProvider(cfg("mellat")).verifyPayment({ authority: "x", status: "OK" })).ok).toBe(false);
    expect(createPaymentProvider(cfg(" Zarinpal ")).key).toBe("zarinpal");
    expect(providerKey({ provider: "" })).toBe("sandbox");
  });
});

describe("coupon burn", () => {
  it("a single-use coupon can be burned only once", async () => {
    const { burnCouponUse } = await import("@/lib/checkout");
    const { prisma } = await import("@/lib/db");
    const c = await prisma.coupon.create({ data: { code: `C${Date.now()}`, type: "FIXED", value: 100, maxUses: 1 } });
    const [a, b] = await Promise.all([burnCouponUse(prisma, c.id), burnCouponUse(prisma, c.id)]);
    expect([a, b].filter(Boolean).length).toBe(1);
    expect((await prisma.coupon.findUniqueOrThrow({ where: { id: c.id } })).usedCount).toBe(1);
  });
});

describe("captcha", () => {
  it("challenges are single-use, case/digit-insensitive, and never expose the answer", async () => {
    const { issueCaptcha, verifyCaptcha, captchaLayout } = await import("@/lib/captcha");
    const { sid } = issueCaptcha();
    expect(sid).toMatch(/^[0-9a-f]{24}$/);
    const layout = captchaLayout(sid)!;
    expect(layout.glyphs).toHaveLength(6);
    const answer = layout.glyphs.map((g) => g.ch).join("");
    expect(verifyCaptcha(sid, answer.toUpperCase())).toBe(true);
    expect(verifyCaptcha(sid, answer)).toBe(false); // consumed

    const second = issueCaptcha();
    expect(verifyCaptcha(second.sid, "zzzzzz")).toBe(false);
    expect(verifyCaptcha(second.sid, captchaLayout(second.sid)?.glyphs.map((g) => g.ch).join("") ?? "")).toBe(false); // wrong guess burned it
    expect(issueCaptcha().sid).not.toBe(issueCaptcha().sid);
  });
});
