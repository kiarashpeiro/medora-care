import { prisma } from "@/lib/db";
import Link from "next/link";
import { orderStatusLabel, DEFAULT_ORDER_STATUSES } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const perPage = 20;
  const where = sp.status ? { status: sp.status } : {};
  const [total, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({ where, orderBy: { placedAt: "desc" }, skip: (page - 1) * perPage, take: perPage }),
  ]);
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string, persianDigits: true,
  });

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">سفارش‌ها ({total})</h1>
      <div className="flex flex-wrap gap-2 text-sm">
        <Link href="/admin/orders" className={`rounded-btn border px-3 py-1.5 ${!sp.status ? "border-primary text-primary" : "border-borderc text-muted"}`}>همه</Link>
        {DEFAULT_ORDER_STATUSES.map((st) => (
          <Link key={st.key} href={`/admin/orders?status=${st.key}`} className={`rounded-btn border px-3 py-1.5 ${sp.status === st.key ? "border-primary text-primary" : "border-borderc text-muted"}`}>{st.label}</Link>
        ))}
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-borderc text-xs text-muted">
            <th className="p-3 text-start">شماره</th><th className="p-3 text-start">مشتری</th><th className="p-3 text-start">تلفن</th>
            <th className="p-3 text-start">مبلغ</th><th className="p-3 text-start">وضعیت</th><th className="p-3 text-start">تاریخ</th><th className="p-3"></th>
          </tr></thead>
          <tbody className="divide-y divide-borderc">
            {orders.map((o) => (
              <tr key={o.id} className="hover:bg-background">
                <td className="p-3 font-medium" dir="ltr">{o.number}</td>
                <td className="p-3">{o.customerName}</td>
                <td className="p-3" dir="ltr">{o.customerPhone}</td>
                <td className="p-3">{money(o.total)}</td>
                <td className="p-3"><span className="badge bg-primary/10 text-primary">{orderStatusLabel(o.status)}</span></td>
                <td className="p-3 text-muted">{o.placedAt.toLocaleDateString("fa-IR")}</td>
                <td className="p-3"><Link href={`/admin/orders/${o.id}`} className="text-xs text-primary hover:underline">جزئیات</Link></td>
              </tr>
            ))}
            {orders.length === 0 && <tr><td colSpan={7} className="p-8 text-center text-muted">سفارشی یافت نشد</td></tr>}
          </tbody>
        </table>
      </div>
      {total > perPage && (
        <nav className="flex flex-wrap justify-center gap-2 text-sm" aria-label="صفحه‌بندی سفارش‌ها">
          {Array.from({ length: Math.ceil(total / perPage) }, (_, i) => i + 1).map((n) => {
            const qs = new URLSearchParams();
            if (sp.status) qs.set("status", sp.status);
            if (n > 1) qs.set("page", String(n));
            const href = `/admin/orders${qs.toString() ? "?" + qs.toString() : ""}`;
            return <a key={n} href={href} className={n === page ? "rounded-btn bg-primary px-3 py-1 text-white" : "rounded-btn border border-borderc px-3 py-1 hover:border-primary"}>{n}</a>;
          })}
        </nav>
      )}
    </div>
  );
}
