"use server";

import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { normalizeIranMobile, isValidIranPostalCode, isValidEmail } from "@/lib/iran";
import { createOrderFromCart } from "@/lib/checkout";
import { activePaymentProvider, providerKey } from "@/lib/payments";
import { paymentSettings } from "@/lib/settings";
import { clearCart } from "@/lib/cart";
import { audit } from "@/lib/audit";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { clientIpFromHeaders } from "@/lib/auth";
import { z } from "zod";

export type CheckoutState = { error?: string };

export async function startCheckoutAction(_prev: CheckoutState | null, formData: FormData): Promise<CheckoutState> {
  const user = await getSessionUser("customer").catch(() => null);
  const s = await getSettings();

  // Build a Zod schema from the admin-defined checkout fields (server-side truth)
  const defs = (s["checkout.fields"] ?? []) as { name: string; label: string; required: boolean; active: boolean }[];
  const shape: Record<string, z.ZodTypeAny> = {};
  for (const f of defs) {
    if (!f.active) continue;
    let rule: z.ZodTypeAny = z.string().trim();
    let base: z.ZodString = z.string().trim();
    if (f.required) base = base.min(1, `${f.label} الزامی است`);
    rule = base;
    if (f.name === "phone") rule = rule.refine((v) => !v || normalizeIranMobile(v) != null, "شماره موبایل نامعتبر است");
    if (f.name === "email") rule = rule.refine((v) => !v || isValidEmail(v), "ایمیل نامعتبر است");
    if (f.name === "postalCode") rule = rule.refine((v) => !v || isValidIranPostalCode(v), "کد پستی باید ۱۰ رقم باشد");
    shape[f.name] = rule.optional();
  }
  const parsed = z.object(shape).safeParse(Object.fromEntries([...formData.entries()].filter(([k]) => typeof formData.get(k) === "string")));
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  const fields = parsed.data as Record<string, string>;
  // Canonical forms so guest orders link to the account at OTP login and per-customer limits hold.
  if (fields.phone) fields.phone = normalizeIranMobile(fields.phone) ?? fields.phone;
  if (fields.email) fields.email = fields.email.toLowerCase();
  const shippingMethodId = String(formData.get("shippingMethodId") ?? "");
  const couponCode = String(formData.get("couponCode") ?? "").trim() || undefined;
  const giftCardCode = String(formData.get("giftCardCode") ?? "").trim() || undefined;
  const customerNote = String(formData.get("customerNote") ?? "").slice(0, 500) || undefined;

  const result = await createOrderFromCart({
    userId: user?.id ?? null,
    fields,
    shippingMethodId,
    couponCode,
    giftCardCode,
    customerNote,
    isBusiness: Boolean(fields.companyName || fields.nationalId),
  });
  if (!result.ok) {
    return { error: result.error === "OUT_OF_STOCK" ? `موجودی کافی نیست: ${result.detail}` : "ثبت سفارش ممکن نشد" };
  }

  const order = await prisma.order.findUniqueOrThrow({ where: { id: result.orderId } });
  const h = await headers();
  await audit({ actorId: user?.id, actorLabel: order.customerName || "guest", action: "order.created", entity: "order", entityId: order.id, ip: clientIpFromHeaders(h) });

  // No real gateway connected (provider=sandbox): skip the payment redirect and
  // hand the order to the seller as a follow-up request. Once a real PSP is
  // configured in settings, checkout goes straight through the gateway instead.
  if (providerKey(paymentSettings(s)) === "sandbox") {
    await prisma.order.update({ where: { id: order.id }, data: { status: "AWAITING_CONTACT" } });
    await prisma.orderEvent.create({ data: { orderId: order.id, type: "STATUS_CHANGE", message: "سفارش برای پیگیری فروشنده ثبت شد (حالت بدون درگاه)", actor: "system" } });
    await clearCart(user?.id ?? null);
    redirect(`/checkout/sent?order=${encodeURIComponent(order.number)}`);
  }

  // Create payment request with the configured provider (card data never touches us)
  const provider = await activePaymentProvider();
  const base = process.env.APP_URL || "http://localhost:3000";
  const callbackUrl = `${base}/checkout/result`;
  const payment = await provider.createPayment({ orderId: order.id, amount: order.total, callbackUrl, description: `سفارش ${order.number}` });
  if (!payment.ok) {
    await prisma.order.update({ where: { id: order.id }, data: { status: "PENDING_PAYMENT" } });
    return { error: `درگاه پرداخت در دسترس نیست: ${payment.error}` };
  }
  await prisma.paymentAttempt.create({
    data: { orderId: order.id, provider: provider.key, amount: order.total, authority: payment.authority, status: "REDIRECTED" },
  });

  // Anonymous guests: attach the order to the browser session via cookie for the result page
  redirect(payment.redirectUrl);
}

export async function clearCartAction() {
  const user = await getSessionUser("customer").catch(() => null);
  await clearCart(user?.id ?? null);
}
