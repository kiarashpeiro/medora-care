import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { DEFAULT_ORDER_STATUSES, orderStatusLabel } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { updateOrderAction } from "@/app/actions/admin-ops";
import { safeJson } from "@/lib/shipping";

export default async function AdminOrderDetail({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ statusError?: string }> }) {
  const { id } = await params;
  const { statusError } = await searchParams;
  const order = await prisma.order.findUnique({
    where: { id },
    include: { items: true, events: { orderBy: { createdAt: "asc" } }, payments: { orderBy: { createdAt: "asc" } }, user: true },
  });
  if (!order) notFound();
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string, persianDigits: true,
  });
  const addr = safeJson<Record<string, string>>(order.shippingAddress, {});

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-xl font-bold" dir="ltr">{order.number}</h1>
        <span className="badge bg-primary/10 text-primary">{orderStatusLabel(order.status)}</span>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          <section className="card divide-y divide-borderc">
            {order.items.map((i) => (
              <div key={i.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                <div><p className="font-medium">{i.name}{i.variantLabel ? ` (${i.variantLabel})` : ""}</p><p className="text-xs text-muted" dir="ltr">{i.sku}</p></div>
                <span className="text-muted">{i.quantity} × {money(i.unitPrice)}</span>
                <b>{money(i.lineTotal)}</b>
              </div>
            ))}
          </section>

          <section className="card p-4 text-sm">
            <h2 className="mb-2 font-bold">صورت‌حساب</h2>
            <div className="grid gap-1 text-muted sm:grid-cols-2">
              <p>جمع سبد: <b className="text-foreground">{money(order.subtotal)}</b></p>
              <p>تخفیف محصولات: {money(order.productDiscount)}</p>
              {order.couponCode && <p>کد تخفیف ({order.couponCode}): {money(order.couponDiscount)}</p>}
              {order.giftCardCode && <p>کارت هدیه ({order.giftCardCode}): {money(order.giftCardDiscount)}</p>}
              <p>ارسال: {money(order.shippingCost)}</p>
              <p>مالیات: {money(order.taxTotal)}</p>
              <p className="text-base font-bold text-foreground">جمع کل: {money(order.total)}</p>
            </div>
          </section>

          <section className="card p-4">
            <h2 className="mb-2 font-bold">تاریخچه وضعیت</h2>
            <ol className="space-y-1.5 text-sm text-muted">
              {order.events.map((e) => (
                <li key={e.id}>• {e.message} <span className="text-xs">({e.actor} — {e.createdAt.toLocaleString("fa-IR")})</span></li>
              ))}
            </ol>
          </section>
        </div>

        <div className="space-y-4">
          <section className="card p-4 text-sm">
            <h2 className="mb-2 font-bold">مشتری</h2>
            <p>{order.customerName} {order.isBusiness && <span className="badge bg-info/10 text-info">B2B</span>}</p>
            <p dir="ltr" className="text-muted">{order.customerPhone}</p>
            {order.customerEmail && <p dir="ltr" className="text-muted">{order.customerEmail}</p>}
            <p className="mt-2 leading-6 text-muted">{[addr.province, addr.city, addr.address].filter(Boolean).join("، ")}</p>
            {addr.postalCode && <p dir="ltr" className="text-xs text-muted">{addr.postalCode}</p>}
          </section>

          <section className="card p-4 text-sm">
            <h2 className="mb-2 font-bold">پرداخت</h2>
            {order.payments.map((p) => (
              <p key={p.id} className="text-muted" dir="ltr">{p.provider} / {p.status} / {p.ref ?? p.authority?.slice(0, 8) ?? "-"}</p>
            ))}
            {order.payments.length === 0 && <p className="text-muted">تراکنشی ثبت نشده</p>}
          </section>

          <form action={updateOrderAction} className="card space-y-3 p-4">
            <input type="hidden" name="id" value={order.id} />
            <h2 className="font-bold">تغییر وضعیت</h2>
            {statusError && (
              <p role="alert" className="rounded-btn bg-danger/10 p-2 text-xs text-danger">
                {statusError === "TERMINAL" ? "سفارش لغوشده یا بازپرداخت‌شده قابل تغییر وضعیت نیست."
                  : statusError.startsWith("OUT_OF_STOCK") ? `موجودی کافی نیست: ${statusError.slice(13)}`
                  : "تغییر وضعیت انجام نشد."}
              </p>
            )}
            {(order.status === "CANCELLED" || order.status === "REFUNDED") && (
              <p className="text-xs text-muted">این سفارش نهایی شده است؛ فقط یادداشت داخلی قابل ویرایش است.</p>
            )}
            <select name="status" defaultValue={order.status} className="input" disabled={order.status === "CANCELLED" || order.status === "REFUNDED"}>
              {DEFAULT_ORDER_STATUSES.map((st) => <option key={st.key} value={st.key}>{st.label}</option>)}
            </select>
            <div>
              <label className="label" htmlFor="adminNote">یادداشت داخلی (برای مشتری نمایش داده نمی‌شود)</label>
              <textarea id="adminNote" name="adminNote" rows={3} defaultValue={order.adminNote ?? ""} className="input" />
            </div>
            <button className="btn-primary w-full !py-2 !text-sm">ذخیره</button>
          </form>
        </div>
      </div>
    </div>
  );
}
