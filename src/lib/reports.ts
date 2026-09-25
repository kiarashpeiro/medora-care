/** Daily sales report (scheduled email to the administrator). */
import { prisma } from "@/lib/db";
import { getSettings, emailSettings } from "@/lib/settings";
import { formatMoney, toPersianDigits } from "@/lib/money";
import { sendTemplateEmail } from "@/lib/mail";

export async function buildDailyReport(dayStart = new Date(new Date().setHours(0, 0, 0, 0))): Promise<{
  rows: { number: string; customer: string; contact: string; items: string; total: number; ref: string | null; at: Date }[];
  totals: { orders: number; gross: number; discounts: number; giftCards: number; shipping: number; tax: number; net: number };
  html: string;
}> {
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const orders = await prisma.order.findMany({
    where: { status: { in: ["PAID", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"] }, paidAt: { gte: dayStart, lt: dayEnd } },
    include: { items: true, payments: true },
    orderBy: { paidAt: "asc" },
  });
  const all = await getSettings();
  const m = {
    displayUnit: all["currency.displayUnit"] as string,
    rate: all["currency.displayUnitRate"] as number,
    symbol: all["currency.symbol"] as string,
    position: all["currency.symbolPosition"] as string,
    persianDigits: true,
  };
  const totals = {
    orders: orders.length,
    gross: orders.reduce((a, o) => a + o.subtotal, 0),
    discounts: orders.reduce((a, o) => a + o.productDiscount + o.couponDiscount, 0),
    giftCards: orders.reduce((a, o) => a + o.giftCardDiscount, 0),
    shipping: orders.reduce((a, o) => a + o.shippingCost, 0),
    tax: orders.reduce((a, o) => a + o.taxTotal, 0),
    net: orders.reduce((a, o) => a + o.total, 0),
  };
  const rows = orders.map((o) => ({
    number: o.number,
    customer: o.customerName,
    contact: `${o.customerPhone}${o.customerEmail ? " / " + o.customerEmail : ""}`,
    items: o.items.map((i) => `${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""} × ${toPersianDigits(i.quantity)}`).join("، "),
    total: o.total,
    ref: o.payments.find((p) => p.status === "VERIFIED")?.ref ?? null,
    at: o.paidAt ?? o.placedAt,
  }));
  const money = (n: number) => formatMoney(n, m);
  const html = `
  <h3>گزارش فروش روزانه — ${toPersianDigits(dayStart.toLocaleDateString("fa-IR"))}</h3>
  <ul>
    <li>تعداد سفارش موفق: <b>${toPersianDigits(totals.orders)}</b></li>
    <li>فروش ناخالص: <b>${money(totals.gross)}</b></li>
    <li>تخفیف‌ها: ${money(totals.discounts)}</li>
    <li>کارت هدیه: ${money(totals.giftCards)}</li>
    <li>درآمد ارسال: ${money(totals.shipping)}</li>
    <li>مالیات: ${money(totals.tax)}</li>
    <li>خالص: <b>${money(totals.net)}</b></li>
  </ul>
  ${rows.length ? `<table border="1" cellpadding="6" style="border-collapse:collapse;width:100%;font-size:13px">
    <tr style="background:#f0f5f5"><th>سفارش</th><th>مشتری</th><th>تماس</th><th>اقلام</th><th>مبلغ</th><th>کد پیگیری</th></tr>
    ${rows.map((r) => `<tr><td>${r.number}</td><td>${r.customer}</td><td>${r.contact}</td><td>${r.items}</td><td>${money(r.total)}</td><td>${r.ref ?? "-"}</td></tr>`).join("")}
  </table>` : "<p>سفارش موفقی در این بازه ثبت نشده است.</p>"}`;
  return { rows, totals, html };
}

export async function maybeSendDailyReport(): Promise<void> {
  const all = await getSettings();
  const cfg = emailSettings(all);
  if (!all["email.dailyReportEnabled"]) return;
  const recipient = cfg.dailyReportRecipient || process.env.ADMIN_EMAIL;
  if (!recipient) return;
  const { html } = await buildDailyReport();
  await sendTemplateEmail(
    "daily_sales_report",
    recipient,
    { reportDate: new Date().toLocaleDateString("fa-IR") },
    { subject: "گزارش فروش روزانه", body: html }
  );
}
