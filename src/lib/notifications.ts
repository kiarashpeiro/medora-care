/** Customer-facing order confirmation email. The admin writes only a short
 *  plain-text message (template); the site ALWAYS appends the full
 *  purchased-items list, totals, payment reference and delivery address. */
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney, toPersianDigits } from "@/lib/money";
import { renderTemplate, sendPlainEmail } from "@/lib/mail";

export async function sendOrderConfirmation(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true, payments: true } });
  if (!order || !order.customerEmail) return;
  const all = await getSettings();
  if (!all["email.orderConfirmationEnabled"]) return;

  // Send only once per order.
  const already = await prisma.orderEvent.findFirst({ where: { orderId, type: "CONFIRMATION_SENT" } });
  if (already) return;

  const m = {
    displayUnit: all["currency.displayUnit"] as string,
    rate: all["currency.displayUnitRate"] as number,
    symbol: all["currency.symbol"] as string,
    position: all["currency.symbolPosition"] as string,
    persianDigits: all["general.persianDigits"] as boolean,
  };
  const money = (n: number) => formatMoney(n, m);
  const addr = JSON.parse(order.shippingAddress || "{}");
  const vars = { orderNumber: order.number, customerName: order.customerName };

  // Admin's own message (template body — plain text, {{vars}} supported).
  const tpl = await prisma.notificationTemplate.findUnique({ where: { key: "order_confirmation" } });
  if (tpl && !tpl.isEnabled) return;
  const adminText = renderTemplate(
    tpl?.body ?? `${vars.customerName} عزیز،\nسفارش شما با شماره ${vars.orderNumber} با موفقیت ثبت و پرداخت شد. ✅\nاز اعتماد شما سپاسگزاریم.`,
    vars
  );
  const subject = renderTemplate(tpl?.subject ?? `تایید سفارش ${vars.orderNumber} — ${vars.customerName}`, vars);

  // Site-appended part: exactly what was purchased + totals.
  const itemLines = order.items.map(
    (i, idx) =>
      `${toPersianDigits(idx + 1)}) ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}` +
      ` — ${toPersianDigits(i.quantity)} عدد — واحد: ${money(i.unitPrice)} — جمع: ${money(i.lineTotal)}`
  );
  const purchasedBlock =
    `\n\n——— محصولات خریداری‌شده ———\n${itemLines.join("\n")}` +
    `\n\nجمع سبد: ${money(order.subtotal)}` +
    (order.productDiscount > 0 ? `\nتخفیف محصولات: ${money(order.productDiscount)}` : "") +
    (order.couponDiscount > 0 ? `\nکد تخفیف (${order.couponCode}): ${money(order.couponDiscount)}` : "") +
    (order.giftCardDiscount > 0 ? `\nکارت هدیه (${order.giftCardCode}): ${money(order.giftCardDiscount)}` : "") +
    `\nهزینهٔ ارسال: ${money(order.shippingCost)}` +
    (order.taxTotal > 0 ? `\nمالیات: ${money(order.taxTotal)}` : "") +
    `\nمبلغ نهایی: ${money(order.total)}` +
    `\nکد پیگیری پرداخت: ${order.payments.find((p) => p.status === "VERIFIED")?.ref ?? "-"}` +
    `\nنشانی ارسال: ${[addr.province, addr.city, addr.address].filter(Boolean).join("، ")}` +
    `\n\nاین بخش به‌صورت خودکار توسط سایت تکمیل شده است.`;

  const sent = await sendPlainEmail(order.customerEmail, subject, adminText + purchasedBlock);
  if (sent.ok) {
    await prisma.orderEvent.create({
      data: { orderId: order.id, type: "CONFIRMATION_SENT", message: "ایمیل تایید خرید برای مشتری ارسال شد", actor: "system" },
    });
  }
}
