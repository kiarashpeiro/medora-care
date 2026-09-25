/** Customer-facing order confirmation email (admin-editable template). */
import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney, toPersianDigits } from "@/lib/money";
import { sendTemplateEmail } from "@/lib/mail";

export async function sendOrderConfirmation(orderId: string): Promise<void> {
  const order = await prisma.order.findUnique({ where: { id: orderId }, include: { items: true, payments: true } });
  if (!order || !order.customerEmail) return;
  const all = await getSettings();
  if (!all["email.orderConfirmationEnabled"]) return;
  const m = {
    displayUnit: all["currency.displayUnit"] as string,
    rate: all["currency.displayUnitRate"] as number,
    symbol: all["currency.symbol"] as string,
    position: all["currency.symbolPosition"] as string,
    persianDigits: all["general.persianDigits"] as boolean,
  };
  const money = (n: number) => formatMoney(n, m);
  const addr = JSON.parse(order.shippingAddress || "{}");
  const itemsHtml = order.items.map((i) =>
    `<tr><td>${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}</td><td>${toPersianDigits(i.quantity)}</td><td>${money(i.unitPrice)}</td><td>${money(i.lineTotal)}</td></tr>`
  ).join("");
  const body = `
  <p>${order.customerName} عزیز،</p>
  <p>سفارش شما با شماره <b>${order.number}</b> با موفقیت پرداخت شد. ✅</p>
  <table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px">
    <tr style="background:#f0f5f5"><th>محصول</th><th>تعداد</th><th>قیمت واحد</th><th>جمع</th></tr>
    ${itemsHtml}
  </table>
  <p>
    جمع سبد: ${money(order.subtotal)}<br/>
    ${order.productDiscount > 0 ? `تخفیف محصولات: ${money(order.productDiscount)}<br/>` : ""}
    ${order.couponDiscount > 0 ? `کد تخفیف (${order.couponCode}): ${money(order.couponDiscount)}<br/>` : ""}
    ${order.giftCardDiscount > 0 ? `کارت هدیه (${order.giftCardCode}): ${money(order.giftCardDiscount)}<br/>` : ""}
    ارسال: ${money(order.shippingCost)}<br/>
    ${order.taxTotal > 0 ? `مالیات: ${money(order.taxTotal)}<br/>` : ""}
    <b>مبلغ نهایی: ${money(order.total)}</b><br/>
    کد پیگیری پرداخت: ${order.payments.find((p) => p.status === "VERIFIED")?.ref ?? "-"}
  </p>
  <p>نشانی ارسال: ${[addr.province, addr.city, addr.address].filter(Boolean).join("، ")}</p>
  <p>از اعتماد شما سپاسگزاریم.</p>`;
  await sendTemplateEmail(
    "order_confirmation",
    order.customerEmail,
    { orderNumber: order.number, customerName: order.customerName },
    { subject: `تایید سفارش ${order.number}`, body }
  );
}
