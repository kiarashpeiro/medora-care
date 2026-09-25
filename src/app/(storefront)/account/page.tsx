import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { orderStatusLabel } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { dict } from "@/lib/i18n";
import { MountedBlocks } from "@/lib/cms-mounts";

export const metadata = { title: "حساب من" };

export default async function AccountPage() {
  const user = await getSessionUser("customer");
  if (!user) redirect("/login");
  const [orders, s] = await Promise.all([
    prisma.order.findMany({ where: { userId: user.id }, orderBy: { placedAt: "desc" }, take: 5 }),
    getSettings(),
  ]);
  const t = dict((s["general.defaultLanguage"] as string) || "fa");
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string,
    persianDigits: s["general.persianDigits"] as boolean,
  });

  return (
    <div className="mx-auto max-w-4xl">
      <MountedBlocks route="account" position="top" />
      <h1 className="mb-6 font-heading text-2xl font-bold">{t.dashboard}</h1>
      <div className="grid gap-4 sm:grid-cols-3">
        <Link href="/account/orders" className="card p-5 hover:border-primary"><p className="font-bold">🧾 {t.orders}</p><p className="mt-1 text-sm text-muted">مشاهده و پیگیری سفارش‌ها</p></Link>
        <Link href="/account/profile" className="card p-5 hover:border-primary"><p className="font-bold">👤 {t.profile}</p><p className="mt-1 text-sm text-muted">ویرایش اطلاعات و رمز عبور</p></Link>
        <Link href="/account/addresses" className="card p-5 hover:border-primary"><p className="font-bold">📍 {t.addresses}</p><p className="mt-1 text-sm text-muted">دفترچه نشانی</p></Link>
      </div>
      <h2 className="mb-3 mt-8 font-heading text-lg font-bold">آخرین سفارش‌ها</h2>
      {orders.length === 0 ? (
        <p className="card p-6 text-center text-sm text-muted">هنوز سفارشی ثبت نکرده‌اید. <Link href="/shop" className="text-primary">{t.continueShopping}</Link></p>
      ) : (
        <div className="card divide-y divide-borderc">
          {orders.map((o) => (
            <Link key={o.id} href={`/account/orders/${o.id}`} className="flex items-center justify-between gap-3 p-4 text-sm hover:bg-background">
              <span className="font-medium" dir="ltr">{o.number}</span>
              <span className="badge bg-primary/10 text-primary">{orderStatusLabel(o.status)}</span>
              <span className="text-muted">{o.placedAt.toLocaleDateString("fa-IR")}</span>
              <b>{money(o.total)}</b>
            </Link>
          ))}
        </div>
      )}
      <MountedBlocks route="account" position="bottom" />
    </div>
  );
}
