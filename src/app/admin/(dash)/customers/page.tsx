import { prisma } from "@/lib/db";
import { updateCustomerAction } from "@/app/actions/admin-catalog";

export default async function AdminCustomers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const q = (await searchParams).q ?? "";
  const where = q ? { role: "CUSTOMER", OR: [{ phone: { contains: q } }, { email: { contains: q } }, { firstName: { contains: q } }, { lastName: { contains: q } }] } : { role: "CUSTOMER" };
  const [total, customers] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({ where, orderBy: { createdAt: "desc" }, take: 50, include: { _count: { select: { orders: true } } } }),
  ]);

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-3">
        <h1 className="font-heading text-xl font-bold">مشتریان ({total})</h1>
        <a href={`/api/admin/export?type=customers${q ? `&q=${encodeURIComponent(q)}` : ""}`}
          className="btn-outline ms-auto !py-1.5 !text-sm" download>⬇ دانلود گزارش مشتریان</a>
        <form className="flex gap-2">
          <input name="q" defaultValue={q} placeholder="جستجو: نام، تلفن، ایمیل" className="input !w-64" />
          <button className="btn-outline !py-1.5 !text-sm">جستجو</button>
        </form>
      </div>
      <div className="grid gap-3 lg:grid-cols-2">
        {customers.map((c) => (
          <form key={c.id} action={updateCustomerAction} className="card space-y-2 p-4 text-sm">
            <input type="hidden" name="id" value={c.id} />
            <div className="flex items-center justify-between">
              <b>{[c.firstName, c.lastName].filter(Boolean).join(" ") || "بدون نام"}</b>
              <span className="text-xs text-muted">{c._count.orders} سفارش · عضویت {c.createdAt.toLocaleDateString("fa-IR")}</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input name="firstName" defaultValue={c.firstName ?? ""} placeholder="نام" className="input" />
              <input name="lastName" defaultValue={c.lastName ?? ""} placeholder="نام خانوادگی" className="input" />
              <input name="phone" defaultValue={c.phone ?? ""} placeholder="موبایل" className="input" dir="ltr" />
              <input name="email" defaultValue={c.email ?? ""} placeholder="ایمیل" className="input" dir="ltr" />
            </div>
            {(() => { try { return Object.entries(JSON.parse(c.extra || "{}")); } catch { return []; } })().filter(([k]) => !["email", "firstName", "lastName", "phone"].includes(k)).map(([k, v]) => (
              <p key={k} className="text-xs text-muted">{k}: {String(v)}</p>
            ))}
            <div className="flex items-center justify-between">
              <label className="flex items-center gap-2 text-xs"><input type="checkbox" name="isActive" defaultChecked={c.isActive} /> فعال</label>
              {c.isPhoneVerified ? <span className="badge bg-success/10 text-success">موبایل تایید شده</span> : <span className="badge bg-warning/10 text-warning">تایید نشده</span>}
              <button className="btn-primary !py-1.5 !text-xs">ذخیره</button>
            </div>
          </form>
        ))}
        {customers.length === 0 && <p className="card p-8 text-center text-muted lg:col-span-2">مشتری‌ای یافت نشد</p>}
      </div>
    </div>
  );
}
