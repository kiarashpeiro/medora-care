import { prisma } from "@/lib/db";
import { DEFAULT_ORDER_STATUSES } from "@/lib/order-status";

export default async function AdminAuditLogs({ searchParams }: { searchParams: Promise<{ page?: string; action?: string }> }) {
  const sp = await searchParams;
  const page = Math.max(1, Number(sp.page ?? 1));
  const perPage = 40;
  const actionFilter = sp.action?.trim() || "";
  const where = actionFilter ? { action: { contains: actionFilter } } : {};
  const [total, logs] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({ where, orderBy: { createdAt: "desc" }, skip: (page - 1) * perPage, take: perPage }),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">گزارش رخدادها ({total})</h1>
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <form className="flex gap-2">
          <input name="action" defaultValue={sp.action} placeholder="فیلتر نوع رخداد: login، settings.changed…" className="input !w-72" dir="ltr" />
          <button className="btn-outline !py-1.5 !text-sm">فیلتر</button>
        </form>
        <a href={`/api/admin/export?type=audit-logs${actionFilter ? `&action=${encodeURIComponent(actionFilter)}` : ""}`}
          className="btn-outline ms-auto !py-1.5 !text-sm" download>⬇ دانلود گزارش رخدادها</a>
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full text-xs">
          <thead><tr className="border-b border-borderc text-muted">
            <th className="p-2 text-start">زمان</th><th className="p-2 text-start">عامل</th><th className="p-2 text-start">رخداد</th>
            <th className="p-2 text-start">موجودیت</th><th className="p-2 text-start">IP</th><th className="p-2 text-start">جزئیات</th>
          </tr></thead>
          <tbody className="divide-y divide-borderc">
            {logs.map((l) => (
              <tr key={l.id} className="align-top">
                <td className="whitespace-nowrap p-2">{l.createdAt.toLocaleString("fa-IR")}</td>
                <td className="p-2">{l.actorLabel}</td>
                <td className="p-2 font-medium" dir="ltr">{l.action}</td>
                <td className="p-2" dir="ltr">{l.entity ? `${l.entity}:${l.entityId?.slice(0, 8) ?? ""}` : "—"}</td>
                <td className="p-2" dir="ltr">{l.ip ?? "—"}</td>
                <td className="max-w-md break-all p-2 text-muted" dir="ltr">{l.after ?? l.before ?? "—"}</td>
              </tr>
            ))}
            {logs.length === 0 && <tr><td colSpan={6} className="p-6 text-center text-muted">رخدادی ثبت نشده</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted">مقادیر حساس (رمز، توکن، کلید) پیش از ثبت به‌صورت خودکار حذف می‌شوند. وضعیت‌های سفارش: {DEFAULT_ORDER_STATUSES.map((s) => s.label).join("، ")}</p>
      {total > perPage && (
        <nav className="flex justify-center gap-2 text-sm">
          {Array.from({ length: Math.ceil(total / perPage) }, (_, i) => i + 1).map((n) => (
            <a key={n} href={`/admin/audit-logs?page=${n}`} className={n === page ? "rounded-btn bg-primary px-3 py-1 text-white" : "rounded-btn border border-borderc px-3 py-1"}>{n}</a>
          ))}
        </nav>
      )}
    </div>
  );
}
