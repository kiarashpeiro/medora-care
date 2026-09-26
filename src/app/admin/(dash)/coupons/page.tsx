import { prisma } from "@/lib/db";
import { saveCouponAction, deleteCouponAction, saveGiftCardAction } from "@/app/actions/admin-ops";
import { getSettings } from "@/lib/settings";
import { formatMoney } from "@/lib/money";
import { safeJson } from "@/lib/shipping";

export default async function AdminCoupons() {
  const [coupons, giftCards, s] = await Promise.all([
    prisma.coupon.findMany({ orderBy: { code: "asc" } }),
    prisma.giftCard.findMany({ orderBy: { createdAt: "desc" }, include: { redemptions: true } }),
    getSettings(),
  ]);
  const money = (n: number) => formatMoney(n, {
    displayUnit: s["currency.displayUnit"] as string, rate: s["currency.displayUnitRate"] as number,
    symbol: s["currency.symbol"] as string, position: s["currency.symbolPosition"] as string, persianDigits: true,
  });

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">تخفیف‌ها و کارت‌های هدیه</h1>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold">کدهای تخفیف ({coupons.length})</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-borderc text-xs text-muted">
              <th className="p-3 text-start">کد</th><th className="p-3 text-start">نوع</th><th className="p-3 text-start">مقدار</th>
              <th className="p-3 text-start">حداقل سفارش</th><th className="p-3 text-start">مصرف</th><th className="p-3 text-start">اعتبار</th><th className="p-3"></th>
            </tr></thead>
            <tbody className="divide-y divide-borderc">
              {coupons.map((c) => (
                <tr key={c.id}>
                  <td className="p-3 font-bold" dir="ltr">{c.code}</td>
                  <td className="p-3">{c.type === "PERCENT" ? "درصدی" : "مبلغ ثابت"}</td>
                  <td className="p-3">{c.type === "PERCENT" ? `${c.value}٪` : money(c.value)}</td>
                  <td className="p-3">{money(c.minOrder)}</td>
                  <td className="p-3">{c.usedCount}/{c.maxUses ?? "∞"}</td>
                  <td className="p-3 text-xs text-muted">{c.endsAt ? c.endsAt.toLocaleDateString("fa-IR") : "بدون انقضا"} {c.isActive ? "" : "(غیرفعال)"}</td>
                  <td className="p-3"><form action={deleteCouponAction}><input type="hidden" name="id" value={c.id} /><button className="text-xs text-danger">حذف</button></form></td>
                </tr>
              ))}
              {coupons.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted">کد تخفیفی ثبت نشده</td></tr>}
            </tbody>
          </table>
        </div>
        <details className="card p-4">
          <summary className="cursor-pointer font-bold text-primary">+ کد تخفیف جدید</summary>
          <form action={saveCouponAction} className="mt-3 grid gap-3 text-sm sm:grid-cols-3">
            <div><label className="label">کد *</label><input name="code" required className="input" dir="ltr" /></div>
            <div><label className="label">نوع</label><select name="type" className="input"><option value="PERCENT">درصدی</option><option value="FIXED">مبلغ ثابت (ریال)</option></select></div>
            <div><label className="label">مقدار *</label><input name="value" type="number" required className="input" /></div>
            <div><label className="label">حداقل سفارش (ریال)</label><input name="minOrder" type="number" defaultValue={0} className="input" /></div>
            <div><label className="label">سقف تخفیف (ریال)</label><input name="maxDiscount" type="number" className="input" /></div>
            <div><label className="label">حداکثر تعداد استفاده</label><input name="maxUses" type="number" className="input" /></div>
            <div><label className="label">شروع</label><input name="startsAt" type="date" className="input" /></div>
            <div><label className="label">پایان</label><input name="endsAt" type="date" className="input" /></div>
            <div><label className="label">محدود به کالا/دسته (IDها با کاما)</label><input name="productIds" placeholder="product IDs" className="input" dir="ltr" /></div>
            <label className="flex items-center gap-2 text-xs sm:col-span-3"><input type="checkbox" name="isActive" defaultChecked /> فعال</label>
            <button className="btn-primary !py-2 !text-sm sm:col-span-3">ایجاد کد تخفیف</button>
          </form>
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="font-heading text-lg font-bold">کارت‌های هدیه ({giftCards.length})</h2>
        <div className="card overflow-x-auto">
          <table className="w-full text-sm">
            <thead><tr className="border-b border-borderc text-xs text-muted">
              <th className="p-3 text-start">کد</th><th className="p-3 text-start">ارزش اولیه</th><th className="p-3 text-start">مانده</th>
              <th className="p-3 text-start">انقضا</th><th className="p-3 text-start">برداشت‌ها</th><th className="p-3 text-start">وضعیت</th><th className="p-3"></th>
            </tr></thead>
            <tbody className="divide-y divide-borderc">
              {giftCards.map((g) => (
                <tr key={g.id}>
                  <td className="p-3 font-bold" dir="ltr">{g.code}</td>
                  <td className="p-3">{money(g.initialAmount)}</td>
                  <td className="p-3">{money(g.balance)}</td>
                  <td className="p-3 text-xs">{g.expiresAt ? g.expiresAt.toLocaleDateString("fa-IR") : "بدون انقضا"}</td>
                  <td className="p-3">{g.redemptions.length}</td>
                  <td className="p-3">{g.isActive ? <span className="badge bg-success/10 text-success">فعال</span> : <span className="badge bg-muted/10 text-muted">غیرفعال</span>}</td>
                  <td className="p-3">
                    <form action={saveGiftCardAction}>
                      <input type="hidden" name="id" value={g.id} />
                      <input type="hidden" name="isActive" value={g.isActive ? "" : "on"} />
                      <button className="text-xs text-primary hover:underline">{g.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}</button>
                    </form>
                  </td>
                </tr>
              ))}
              {giftCards.length === 0 && <tr><td colSpan={7} className="p-6 text-center text-muted">کارت هدیه‌ای ثبت نشده</td></tr>}
            </tbody>
          </table>
        </div>
        <form action={saveGiftCardAction} className="card flex flex-wrap items-end gap-2 p-4 text-sm">
          <div><label className="label">کد (خالی = خودکار)</label><input name="code" className="input !w-40" dir="ltr" /></div>
          <div><label className="label">ارزش (ریال) *</label><input name="initialAmount" type="number" required className="input !w-36" /></div>
          <div><label className="label">انقضا</label><input name="expiresAt" type="date" className="input !w-36" /></div>
          <button className="btn-primary !py-2 !text-sm">ایجاد کارت هدیه</button>
        </form>
      </section>
    </div>
  );
}
