import { prisma } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { orderStatusLabel } from "@/lib/order-status";
import Link from "next/link";
import { toggleMaintenanceAction } from "@/app/actions/admin-ops";

export default async function AdminDashboard() {
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  const paidStatuses = ["PAID", "PROCESSING", "PACKED", "SHIPPED", "DELIVERED"];
  const monthAgo = new Date(Date.now() - 30 * 24 * 3600_000);

  const [paidOrders, pendingPayments, recentOrders, topProducts, lowStock, recentCustomers, trend] = await Promise.all([
    prisma.order.findMany({ where: { status: { in: paidStatuses } } }),
    prisma.order.count({ where: { status: "PENDING_PAYMENT" } }),
    prisma.order.findMany({ orderBy: { placedAt: "desc" }, take: 8, include: { items: true } }),
    prisma.orderItem.groupBy({ by: ["name"], _sum: { quantity: true, lineTotal: true }, orderBy: { _sum: { quantity: "desc" } }, take: 5 }),
    prisma.inventoryItem.findMany({ where: { quantity: { lte: 5 } }, take: 8, include: { product: true } }),
    prisma.user.findMany({ where: { role: "CUSTOMER" }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.order.findMany({ where: { placedAt: { gte: monthAgo }, status: { in: paidStatuses } }, select: { placedAt: true, total: true } }),
  ]);

  const sales = paidOrders.reduce((a, o) => a + o.total, 0);
  const days = Array.from({ length: 14 }, (_, i) => {
    const d = new Date(Date.now() - (13 - i) * 24 * 3600_000);
    const key = d.toISOString().slice(0, 10);
    const daySum = trend.filter((o) => o.placedAt.toISOString().slice(0, 10) === key).reduce((a, o) => a + o.total, 0);
    return { key, sum: daySum };
  });
  const maxDay = Math.max(1, ...days.map((d) => d.sum));

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="font-heading text-xl font-bold">پیشخوان مدیریت</h1>
        {s["general.maintenanceMode"] ? (
          <form action={toggleMaintenanceAction}>
            <input type="hidden" name="enable" value="0" />
            <button className="btn-danger !py-1.5 !text-xs">غیرفعال‌سازی حالت تعمیر</button>
          </form>
        ) : (
          <form action={toggleMaintenanceAction}>
            <input type="hidden" name="enable" value="1" />
            <button className="btn-outline !py-1.5 !text-xs">فعال‌سازی حالت تعمیر</button>
          </form>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="فروش کل (پرداخت‌شده)" value={money(sales)} />
        <Stat label="سفارش موفق" value={String(paidOrders.length)} />
        <Stat label="در انتظار پرداخت" value={String(pendingPayments)} />
        <Stat label="مشتریان" value={String(await prisma.user.count({ where: { role: "CUSTOMER" } }))} />
      </div>

      <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
        <div>
          <p className="text-sm font-bold">وضعیت سایت</p>
          <p className="text-xs text-muted">حالت تعمیر: {s["general.maintenanceMode"] ? <span className="font-bold text-danger">فعال است</span> : <span className="font-bold text-success">غیرفعال</span>}</p>
        </div>
        {s["general.maintenanceMode"] ? (
          <form action={toggleMaintenanceAction}>
            <input type="hidden" name="enable" value="0" />
            <button className="btn-danger !py-1.5 !text-xs">غیرفعال‌سازی حالت تعمیر</button>
          </form>
        ) : (
          <form action={toggleMaintenanceAction}>
            <input type="hidden" name="enable" value="1" />
            <button className="btn-outline !py-1.5 !text-xs">فعال‌سازی حالت تعمیر</button>
          </form>
        )}
      </div>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">روند فروش ۱۴ روز اخیر</h2>
        <div className="flex h-28 items-end gap-1" role="img" aria-label="نمودار فروش روزانه">
          {days.map((d) => (
            <div key={d.key} className="flex-1 rounded-t bg-primary/80" style={{ height: `${Math.max(3, (d.sum / maxDay) * 100)}%` }} title={`${d.key}: ${money(d.sum)}`} />
          ))}
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card p-4">
          <div className="mb-2 flex items-center justify-between"><h2 className="font-bold">سفارش‌های اخیر</h2><Link href="/admin/orders" className="text-xs text-primary">همه</Link></div>
          <ul className="divide-y divide-borderc text-sm">
            {recentOrders.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-2 py-2">
                <Link href={`/admin/orders/${o.id}`} className="font-medium hover:text-primary" dir="ltr">{o.number}</Link>
                <span className="badge bg-primary/10 text-primary">{orderStatusLabel(o.status)}</span>
                <span>{money(o.total)}</span>
              </li>
            ))}
            {recentOrders.length === 0 && <li className="py-4 text-center text-muted">سفارشی نیست</li>}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-2 font-bold">پرفروش‌ترین محصولات</h2>
          <ul className="divide-y divide-borderc text-sm">
            {topProducts.map((p) => (
              <li key={p.name} className="flex justify-between py-2"><span className="line-clamp-1">{p.name}</span><b>{p._sum.quantity} عدد</b></li>
            ))}
            {topProducts.length === 0 && <li className="py-4 text-center text-muted">داده‌ای نیست</li>}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-2 font-bold">موجودی کم / اتمام موجودی</h2>
          <ul className="divide-y divide-borderc text-sm">
            {lowStock.map((inv) => (
              <li key={inv.id} className="flex justify-between py-2">
                <span className="line-clamp-1">{inv.product.name}</span>
                <span className={inv.quantity === 0 ? "text-danger" : "text-warning"}>{inv.quantity} عدد</span>
              </li>
            ))}
            {lowStock.length === 0 && <li className="py-4 text-center text-muted">موجودی همه کالاها مناسب است</li>}
          </ul>
        </section>

        <section className="card p-4">
          <h2 className="mb-2 font-bold">مشتریان اخیر</h2>
          <ul className="divide-y divide-borderc text-sm">
            {recentCustomers.map((c) => (
              <li key={c.id} className="flex justify-between py-2">
                <span>{[c.firstName, c.lastName].filter(Boolean).join(" ") || "—"}</span>
                <span dir="ltr" className="text-muted">{c.phone ?? c.email}</span>
              </li>
            ))}
            {recentCustomers.length === 0 && <li className="py-4 text-center text-muted">مشتری ثبت نشده</li>}
          </ul>
        </section>
      </div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="card p-4">
      <p className="text-xs text-muted">{label}</p>
      <p className="mt-1 font-heading text-lg font-bold">{value}</p>
    </div>
  );
}
