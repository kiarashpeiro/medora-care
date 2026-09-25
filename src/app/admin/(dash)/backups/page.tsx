import { backupStatus } from "@/lib/backups";
import { prisma } from "@/lib/db";
import { createManualBackupAction } from "@/app/actions/admin-ops";
import { getSettings } from "@/lib/settings";

export default async function AdminBackups() {
  const [status, records, s] = await Promise.all([
    backupStatus(),
    prisma.backupRecord.findMany({ orderBy: { createdAt: "desc" }, take: 15 }),
    getSettings(),
  ]);

  return (
    <div className="space-y-4">
      <h1 className="font-heading text-xl font-bold">پشتیبان‌گیری</h1>
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="card p-4"><p className="text-xs text-muted">آخرین پشتیبان موفق</p><p className="mt-1 font-bold">{status.lastOk ? status.lastOk.createdAt.toLocaleString("fa-IR") : "—"}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">سن پشتیبان</p><p className={`mt-1 font-bold ${status.ageHours != null && status.ageHours > 30 ? "text-danger" : ""}`}>{status.ageHours != null ? `${Math.round(status.ageHours)} ساعت` : "—"}</p></div>
        <div className="card p-4"><p className="text-xs text-muted">نسخه‌های نگهداری‌شده</p><p className="mt-1 font-bold">{status.count} (سیاست: {String(s["backup.retentionDays"])} روز)</p></div>
      </div>
      <form action={createManualBackupAction}>
        <button className="btn-primary">+ اجرای پشتیبان‌گیری فوری</button>
      </form>
      <div className="card overflow-x-auto">
        <table className="w-full text-sm">
          <thead><tr className="border-b border-borderc text-xs text-muted">
            <th className="p-3 text-start">فایل</th><th className="p-3 text-start">حجم</th><th className="p-3 text-start">وضعیت</th><th className="p-3 text-start">زمان</th><th className="p-3 text-start">یادداشت</th>
          </tr></thead>
          <tbody className="divide-y divide-borderc">
            {records.map((r) => (
              <tr key={r.id}>
                <td className="p-3 font-mono text-xs" dir="ltr">{r.filename}</td>
                <td className="p-3">{r.sizeBytes ? `${Math.round(r.sizeBytes / 1024)} KB` : "—"}</td>
                <td className="p-3">{r.status === "OK" ? <span className="badge bg-success/10 text-success">موفق</span> : <span className="badge bg-danger/10 text-danger">ناموفق</span>}</td>
                <td className="p-3 text-muted">{r.createdAt.toLocaleString("fa-IR")}</td>
                <td className="p-3 text-xs text-muted">{r.note}</td>
              </tr>
            ))}
            {records.length === 0 && <tr><td colSpan={5} className="p-6 text-center text-muted">پشتیبانی ثبت نشده — به‌صورت روزانه خودکار اجرا می‌شود</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="rounded-btn bg-background p-3 text-xs leading-6 text-muted">
        پشتیبان‌ها روزانه (به وقت تهران) در پوشه <code dir="ltr">backups/</code> ذخیره می‌شوند. برای محیط عملیاتی، مسیر ذخیره مستقل از سرور
        (object storage) را پیکربندی کنید و فایل‌ها را رمزنگاری‌شده نگه دارید. بازگردانی نیاز به تایید مجدد هویت مدیر دارد.
      </p>
    </div>
  );
}
