/** Daily sales report (scheduled email to the administrator):
 *  short plain-text summary + CSV file attachment with every sale of the day. */
import { prisma } from "@/lib/db";
import { getSettings, emailSettings } from "@/lib/settings";
import { formatMoney, toPersianDigits } from "@/lib/money";
import { sendPlainEmail } from "@/lib/mail";

export async function buildDailyReport(dayStart = new Date(new Date().setHours(0, 0, 0, 0))): Promise<{
  rows: { number: string; customer: string; contact: string; items: string; total: number; ref: string | null; at: Date }[];
  totals: { orders: number; gross: number; discounts: number; giftCards: number; shipping: number; tax: number; net: number };
  text: string;
  csv: Buffer;
  csvFilename: string;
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

  const text =
    `گزارش فروش روزانه — ${toPersianDigits(dayStart.toLocaleDateString("fa-IR"))}\n` +
    `==================================================\n` +
    `تعداد سفارش موفق: ${toPersianDigits(totals.orders)}\n` +
    `فروش ناخالص: ${money(totals.gross)}\n` +
    `تخفیف‌ها: ${money(totals.discounts)}\n` +
    `کارت هدیه: ${money(totals.giftCards)}\n` +
    `درآمد ارسال: ${money(totals.shipping)}\n` +
    `مالیات: ${money(totals.tax)}\n` +
    `خالص: ${money(totals.net)}\n` +
    `==================================================\n` +
    (rows.length
      ? rows.map((r) => `${r.number} — ${r.customer} — ${money(r.total)}\n   اقلام: ${r.items}`).join("\n")
      : "سفارش موفقی در این بازه ثبت نشده است.") +
    `\n\nجزئیات کامل در فایل پیوست (قابل باز شدن در Excel).`;

  const csvRows: (string | number)[][] = [["سفارش", "مشتری", "تماس", "اقلام", "مبلغ (ریال)", "کد پیگیری", "زمان پرداخت"]];
  for (const r of rows) csvRows.push([r.number, r.customer, r.contact, r.items, r.total, r.ref ?? "-", r.at.toLocaleString("fa-IR")]);
  csvRows.push([]);
  csvRows.push(["تعداد سفارش", totals.orders]);
  csvRows.push(["فروش ناخالص (ریال)", totals.gross]);
  csvRows.push(["تخفیف‌ها (ریال)", totals.discounts]);
  csvRows.push(["کارت هدیه (ریال)", totals.giftCards]);
  csvRows.push(["هزینهٔ ارسال (ریال)", totals.shipping]);
  csvRows.push(["مالیات (ریال)", totals.tax]);
  csvRows.push(["خالص (ریال)", totals.net]);
  const esc = (v: string | number | null | undefined) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csvBody = csvRows.map((r) => r.map(esc).join(",")).join("\r\n");
  const csv = Buffer.from("\uFEFF" + csvBody, "utf8");
  const csvFilename = `sales-report-${dayStart.toISOString().slice(0, 10)}.csv`;

  return { rows, totals, text, csv, csvFilename };
}

export async function maybeSendDailyReport(): Promise<void> {
  const all = await getSettings();
  const cfg = emailSettings(all);
  if (!all["email.dailyReportEnabled"]) return;
  const recipient = cfg.dailyReportRecipient || process.env.ADMIN_EMAIL;
  if (!recipient) return;
  const { text, csv, csvFilename } = await buildDailyReport();
  await sendPlainEmail(recipient, `گزارش فروش روزانه — ${new Date().toLocaleDateString("fa-IR")}`, text, [
    { filename: csvFilename, content: csv, contentType: "text/csv; charset=utf-8" },
  ]);
}
