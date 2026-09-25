import { redirect } from "next/navigation";
import { prisma } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { orderStatusLabel } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import Link from "next/link";

export const metadata = { title: "سفارش‌های من" };

export default async function AccountOrdersPage() {
  const user = await getSessionUser("customer");
  if (!user) redirect("/login");
  const orders = await prisma.order.findMany({ where: { userId: user.id }, orderBy: { placedAt: "desc" } });
  const s = await getSettings();
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });
  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-6 font-heading text-2xl font-bold">سفارش‌های من</h1>
      {orders.length === 0 ? (
        <p className="card p-6 text-center text-sm text-muted">هنوز سفارشی ثبت نشده است.</p>
      ) : (
        <div className="card divide-y divide-borderc">
          {orders.map((o) => (
            <Link key={o.id} href={`/account/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 p-4 text-sm hover:bg-background">
              <span className="font-medium" dir="ltr">{o.number}</span>
              <span className="badge bg-primary/10 text-primary">{orderStatusLabel(o.status)}</span>
              <span className="text-muted">{o.placedAt.toLocaleDateString("fa-IR")}</span>
              <b>{money(o.total)}</b>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
