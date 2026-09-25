import { redirect, notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { orderStatusLabel } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { safeJson } from "@/lib/shipping";

export default async function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser("customer");
  if (!user) redirect("/login");
  const { id } = await params;
  // IDOR protection: customers may only view their own orders.
  const order = await prisma.order.findFirst({
    where: { id, userId: user.id },
    include: { items: true, events: { orderBy: { createdAt: "asc" } }, payments: true },
  });
  if (!order) notFound();
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  const addr = safeJson<Record<string, string>>(order.shippingAddress, {});
  const ref = order.payments.find((p) => p.status === "VERIFIED")?.ref;

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h1 className="font-heading text-xl font-bold" dir="ltr">{order.number}</h1>
        <span className="badge bg-primary/10 text-primary">{orderStatusLabel(order.status)}</span>
      </div>

      <div className="card mb-4 divide-y divide-borderc">
        {order.items.map((i) => (
          <div key={i.id} className="flex items-center justify-between gap-3 p-4 text-sm">
            <span>{i.name}{i.variantLabel ? ` (${i.variantLabel})` : ""} × {i.quantity}</span>
            <b>{money(i.lineTotal)}</b>
          </div>
        ))}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="card p-5 text-sm">
          <h2 className="mb-2 font-bold">صورت‌حساب</h2>
          <div className="space-y-1 text-muted">
            <p>جمع سبد: {money(order.subtotal)}</p>
            {order.productDiscount > 0 && <p>تخفیف: {money(order.productDiscount)}</p>}
            {order.couponDiscount > 0 && <p>کد تخفیف ({order.couponCode}): {money(order.couponDiscount)}</p>}
            {order.giftCardDiscount > 0 && <p>کارت هدیه ({order.giftCardCode}): {money(order.giftCardDiscount)}</p>}
            <p>ارسال ({order.shippingMethod}): {money(order.shippingCost)}</p>
            {order.taxTotal > 0 && <p>مالیات: {money(order.taxTotal)}</p>}
            <p className="border-t border-borderc pt-2 text-base font-bold text-foreground">پرداخت شده: {money(order.total)}</p>
            {ref && <p dir="ltr">کد پیگیری: {ref}</p>}
          </div>
        </div>
        <div className="card p-5 text-sm">
          <h2 className="mb-2 font-bold">ارسال و وضعیت</h2>
          <p className="text-muted leading-7">{[addr.province, addr.city, addr.address].filter(Boolean).join("، ")}</p>
          <p className="mt-1 text-muted">کد پستی: {addr.postalCode}</p>
          <ol className="mt-3 space-y-1 text-xs text-muted">
            {order.events.map((e) => <li key={e.id}>• {e.message} — {e.createdAt.toLocaleDateString("fa-IR")}</li>)}
          </ol>
        </div>
      </div>
      {/* Internal admin notes, stock quantities and audit data are never rendered for customers. */}
    </div>
  );
}
