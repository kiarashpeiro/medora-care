import { prisma } from "@/lib/db";
import { saveSettingsAction } from "@/app/actions/admin-ops";
import { getSettings, SETTING_DEFAULTS } from "@/lib/settings";
import { IRAN_PROVINCES } from "@/lib/iran";
import { safeJson } from "@/lib/shipping";

export default async function AdminShipping() {
  const [methods, taxRules, s] = await Promise.all([
    prisma.shippingMethod.findMany({ include: { rates: { orderBy: { sortOrder: "asc" } } } }),
    prisma.taxRule.findMany(),
    getSettings(),
  ]);

  // Settings form helper: render a field for each key in this page's subset
  const keys = ["shipping.defaultMethodName", "shipping.freeOver", "shipping.handlingFee", "tax.enabled", "tax.defaultRateBp"];

  return (
    <div className="space-y-6">
      <h1 className="font-heading text-xl font-bold">ارسال و مالیات</h1>

      <section className="card p-4">
        <h2 className="mb-3 font-bold">روش‌های ارسال و قواعد هزینه</h2>
        {methods.map((m) => (
          <div key={m.id} className="mb-4 rounded-card border border-borderc p-3 text-sm">
            <p className="font-bold">{m.name} <span className="badge bg-primary/10 text-primary">{m.provider === "iran_post" ? "پست ایران (آداپتور)" : "جدول نرخ"}</span> {m.isActive ? "" : <span className="text-danger">(غیرفعال)</span>}</p>
            <table className="mt-2 w-full text-xs">
              <thead><tr className="text-muted"><th className="text-start">استان</th><th className="text-start">وزن (گرم)</th><th className="text-start">مبلغ</th><th className="text-start">رایگان بالای</th></tr></thead>
              <tbody className="divide-y divide-borderc">
                {m.rates.map((r) => (
                  <tr key={r.id}>
                    <td className="py-1">{r.province ?? "همه استان‌ها"}</td>
                    <td className="py-1">{r.minWeightG}–{r.maxWeightG ?? "∞"}</td>
                    <td className="py-1">{r.cost.toLocaleString("en-US")} ریال</td>
                    <td className="py-1">{r.freeOver ? r.freeOver.toLocaleString("en-US") : "—"}</td>
                  </tr>
                ))}
                {m.rates.length === 0 && <tr><td colSpan={4} className="py-2 text-muted">نرخی ثبت نشده</td></tr>}
              </tbody>
            </table>
            {m.provider === "iran_post" && (
              <p className="mt-2 text-xs text-warning">
                آداپتور پست ایران تا ارائه مستندات رسمی API و اطلاعات ورود، از نرخ جایگزین پیکربندی‌شده استفاده می‌کند.
              </p>
            )}
          </div>
        ))}
        <p className="text-xs text-muted">قواعد از اولین ردیف منطبق (استان خاص مقدم بر عمومی) محاسبه می‌شود. اعتبار کد پایه: ریال.</p>
      </section>

      <form action={saveSettingsAction} className="card space-y-3 p-4">
        <input type="hidden" name="__keys" value={keys.join(",")} />
        <input type="hidden" name="__type_shipping.freeOver" value="number" />
        <input type="hidden" name="__type_shipping.handlingFee" value="number" />
        <input type="hidden" name="__type_tax.enabled" value="bool" />
        <input type="hidden" name="__type_tax.defaultRateBp" value="number" />
        <h2 className="font-bold">تنظیمات عمومی ارسال/مالیات</h2>
        <div className="grid gap-3 text-sm sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="k1">نام روش پیش‌فرض</label>
            <input id="k1" name="shipping.defaultMethodName" defaultValue={String(s["shipping.defaultMethodName"])} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="k2">ارسال رایگان بالای مبلغ (ریال، ۰=غیرفعال)</label>
            <input id="k2" name="shipping.freeOver" type="number" defaultValue={Number(s["shipping.freeOver"])} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="k3">کارمزد بسته‌بندی (ریال)</label>
            <input id="k3" name="shipping.handlingFee" type="number" defaultValue={Number(s["shipping.handlingFee"])} className="input" />
          </div>
          <div>
            <label className="label" htmlFor="k4">نرخ مالیات پیش‌فرض (بوینت؛ ۱۰۰۰ = ۱۰٪)</label>
            <input id="k4" name="tax.defaultRateBp" type="number" defaultValue={Number(s["tax.defaultRateBp"])} className="input" />
          </div>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="tax.enabled" defaultChecked={Boolean(s["tax.enabled"])} /> فعال‌سازی مالیات</label>
        </div>
        <button className="btn-primary !py-2 !text-sm">ذخیره تنظیمات</button>
      </form>

      <TaxRules rules={taxRules} />
    </div>
  );
}

function TaxRules({ rules }: { rules: { id: string; name: string; rateBp: number; isActive: boolean }[] }) {
  return (
    <section className="card p-4 text-sm">
      <h2 className="mb-2 font-bold">قواعد مالیات ({rules.length})</h2>
      <ul className="space-y-1.5">
        {rules.map((r) => (
          <li key={r.id} className="flex items-center justify-between rounded-btn bg-background px-3 py-2">
            <span>{r.name} — {(r.rateBp / 100).toLocaleString("fa-IR")}٪</span>
            <span>{r.isActive ? "فعال" : "غیرفعال"}</span>
          </li>
        ))}
        {rules.length === 0 && <li className="text-muted">قاعده‌ای ثبت نشده — مالیات از تنظیمات عمومی استفاده می‌کند.</li>}
      </ul>
    </section>
  );
}
